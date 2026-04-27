import type { Metadata } from "next";
import { Providers } from "@/components/Providers";
import styles from "./admin.module.css";

export const metadata: Metadata = {
  title: "Admin Panel - RomanceBooks",
  description: "Admin panel for managing romance books",
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Providers>
      <div className={styles.layout}>
        <main className={styles.main}>
          {children}
        </main>
      </div>
    </Providers>
  );
}
