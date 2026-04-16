# 🏗️ Ride-Share Monorepo Architecture Demonstration

Welcome! This repository demonstrates how to structure a system using a **Monorepo** approach. We will build a unified architecture containing four distinct frontend applications that all share a single central UI design system and communicate with a single central backend service. 

By the end of this guide, you will understand how to isolate domains into strict packages, manage shared dependencies, and orchestrate multiple applications simultaneously using Turborepo.

## 🎯 Architecture Overview

* **Frontends (`apps/*`):** `driver`, `customer`, `admin`, `call-center` (Next.js)
* **Central Backend (`packages/api`):** A shared Express API service demonstrating route and service abstraction.
* **Central Database (`packages/db`):** Prisma ORM with SQLite, acting as the single source of truth for the database schema.
* **Central UI (`packages/ui`):** A shared React component library representing our design system.

---

## 🚀 Step-by-Step Implementation Guide

### Phase 1: Scaffold the Monorepo

We use Turborepo to manage our workspace, as it provides excellent caching and execution orchestration.

1. **Initialize the workspace:**
   ```bash
   npx create-turbo@latest ride-share-monorepo --use pnpm
   cd ride-share-monorepo

   # check to see if your workspace is set up correctly
   pnpm turbo run dev
   ```

2. **Restructure the frontend apps:**
   Turborepo creates `apps/web` and `apps/docs` by default. Remove them and generate our four system applications.
   ```bash
   cd apps
   Remove-Item -Recurse -Force docs, web
   npx create-next-app@latest driver --typescript --tailwind --eslint --app
   npx create-next-app@latest customer --typescript --tailwind --eslint --app
   npx create-next-app@latest admin --typescript --tailwind --eslint --app
   npx create-next-app@latest call-center --typescript --tailwind --eslint --app
   cd ..

   # check to see if your workspace is set up correctly 
   # you should see all apps running on different ports
   pnpm turbo run dev
   ```

### Phase 2: Configure the Central Database (`packages/db`)

Creating a dedicated database package ensures that any service needing database access uses a strictly typed, single source of truth.

1. **Setup the package:**
   ```bash
   mkdir -p packages/db
   cd packages/db
   pnpm init
   pnpm add -D prisma typescript @types/node
   pnpm add @prisma/client
   npx prisma init --datasource-provider sqlite
   ```

2. **Define the Schema (`packages/db/prisma/schema.prisma`):**
   ```prisma
   generator client {
     provider = "prisma-client-js"
   }

   datasource db {
     provider = "sqlite"
     url      = "file:./dev.db"
   }

   model Interaction {
     id        Int      @id @default(autoincrement())
     appName   String   @unique
     clicks    Int      @default(0)
     updatedAt DateTime @updatedAt
   }
   ```

3. **Export the Client (`packages/db/index.ts`):**
   ```typescript
   import { PrismaClient } from '@prisma/client';
   export const prisma = new PrismaClient();
   export * from '@prisma/client';
   ```

4. **Initialize the database:** Run `npx prisma db push` inside `packages/db` to create the SQLite file.

### Phase 3: Build the Central API Package (`packages/api`)

For this demonstration, we will build our backend as a shared package. This is a great way to learn how to modularize logic into services and routes. 

1. **Initialize the API Package:**
   ```bash
   cd ../../packages
   mkdir api
   cd api
   pnpm init
   pnpm add express cors
   pnpm add -D typescript @types/express @types/cors tsx
   ```

2. **Link the Database:**
   Update `packages/api/package.json` to include our local DB package and a dev script:
   ```json
   {
     "name": "@repo/api",
     "scripts": {
       "dev": "tsx server.ts"
     },
     "dependencies": {
       "@repo/db": "workspace:*",
       "cors": "^2.8.5",
       "express": "^4.18.2"
     }
   }
   ```

3. **Create the Services (`packages/api/services.ts`):**
   Abstracting database calls keeps our routes clean.
   ```typescript
   import { prisma } from '@repo/db';

   export const getClickStats = async () => {
     return await prisma.interaction.findMany();
   };

   export const registerClick = async (appName: string) => {
     return await prisma.interaction.upsert({
       where: { appName },
       update: { clicks: { increment: 1 } },
       create: { appName, clicks: 1 },
     });
   };
   ```

4. **Create the Routes (`packages/api/routes.ts`):**
   ```typescript
   import { Router } from 'express';
   import { getClickStats, registerClick } from './services';

   export const clickRoutes = Router();

   clickRoutes.get('/clicks', async (req, res) => {
     const stats = await getClickStats();
     res.json(stats);
   });

   clickRoutes.post('/clicks', async (req, res) => {
     const { appName } = req.body;
     const result = await registerClick(appName);
     res.json(result);
   });
   ```

5. **Create the Server (`packages/api/server.ts`):**
   ```typescript
   import express from 'express';
   import cors from 'cors';
   import { clickRoutes } from './routes';

   const app = express();
   app.use(cors());
   app.use(express.json());
   app.use(clickRoutes);

   app.listen(3001, () => console.log('Central API Package running on port 3001'));
   ```

> 💡 **Architectural Note: `packages/` vs `apps/`**
> In this guide, we built the API inside `packages/api` to demonstrate package-level service abstraction. However, in a real-world, deployable application, **execution environments (servers) should live in the `apps/` directory.** > Packages are traditionally meant for shared library code (like our UI or DB logic) that gets *imported* elsewhere. If you were taking this system to production, you would move `packages/api` to `apps/api` so it can be deployed independently as a standalone Node.js service (e.g., to Docker, AWS, or Render), while keeping `packages/db` as the shared dependency it imports.

### Phase 4: Establish the Central UI (`packages/ui`)

1. **Create the Shared Component (`packages/ui/src/button.tsx`):**
   ```tsx
   import * as React from "react";

   interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
     appName: string;
     children: React.ReactNode;
   }

   export const SharedButton = ({ appName, children, ...props }: ButtonProps) => {
     return (
       <button
         className="px-4 py-2 bg-slate-900 text-white rounded-md font-medium hover:bg-slate-800 transition-colors"
         {...props}
       >
         {children}
       </button>
     );
   };
   ```

2. Export it in `packages/ui/src/index.ts`.

### Phase 5: Wire the Frontend Applications

Apply this logic to `apps/driver`, and then replicate it across `customer`, `admin`, and `call-center`.

1. **Add Dependencies:**
   In `apps/driver/package.json`:
   ```json
   "dependencies": {
     "@repo/ui": "workspace:*",
     "next": "14.x"
   }
   ```

2. **Implement the Dashboard (`apps/driver/src/app/page.tsx`):**
   ```tsx
   'use client';
   
   import { useEffect, useState } from 'react';
   import { SharedButton } from '@repo/ui/button';

   export default function AppDashboard() {
     const [stats, setStats] = useState([]);
     const APP_NAME = 'Driver App'; // Change this per application

     const fetchStats = async () => {
       const res = await fetch('http://localhost:3001/clicks');
       setStats(await res.json());
     };

     useEffect(() => { fetchStats(); }, []);

     const handleClick = async () => {
       await fetch('http://localhost:3001/clicks', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ appName: APP_NAME }),
       });
       fetchStats();
     };

     return (
       <div className="p-8 max-w-2xl mx-auto font-sans">
         <h1 className="text-2xl font-bold mb-6">{APP_NAME} Dashboard</h1>
         
         <div className="mb-8">
           <SharedButton appName={APP_NAME} onClick={handleClick}>
             Trigger Central Action
           </SharedButton>
         </div>

         <div className="border p-4 rounded-md bg-gray-50 text-gray-900">
           <h2 className="text-lg font-semibold mb-4">System-Wide Telemetry</h2>
           <ul>
             {stats.map((stat: any) => (
               <li key={stat.appName} className="flex justify-between py-2 border-b last:border-0">
                 <span>{stat.appName}</span>
                 <span className="font-mono">{stat.clicks} clicks</span>
               </li>
             ))}
           </ul>
         </div>
       </div>
     );
   }
   ```

### Phase 6: Orchestration

Configure Turborepo to run everything at once. In the root `turbo.json`:

```json
{
  "$schema": "https://turbo.build/schema.json",
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

### 🏃‍♂️ Running the System

From the root of your monorepo, run:
```bash
pnpm install
pnpm dev
```

Turborepo will spin up the Express API (port 3001) and all four Next.js applications on different ports (usually 3000, 3002, 3003, 3004). Open multiple tabs, click the shared button in any app, and watch the central database update the telemetry across your entire monorepo ecosystem instantly!