import { db, clickStats, sql } from "@repo/db";

const validApps = ["driver", "customer", "admin", "call-center"] as const;

export async function getAllClicks() {
    const stats = await db.select().from(clickStats);
    const result: Record<string, number> = {};
    validApps.forEach((app) => {
        result[app] = stats.find((s) => s.app === app)?.count ?? 0;
    });
    return result;
}

export async function incrementClick(app: string) {
    if (!validApps.includes(app as any)) throw new Error("Invalid app");
    await db
        .insert(clickStats)
        .values({ app, count: 1 })
        .onConflictDoUpdate({
            target: clickStats.app,
            set: { count: sql`${clickStats.count} + 1` },
        });
}