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