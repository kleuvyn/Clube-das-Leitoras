import { redirect } from "next/navigation";
import { requireMember } from "@/lib/auth";
import { executeCalendarioQuery } from "@/lib/calendario-db";
import { getReadingSummary } from "@/lib/calendario-reading-summary";
import { CalendarioClient } from "@/components/calendario/CalendarioClient";
import { getDemoBooks } from "@/lib/calendario-demo-books";

export const dynamic = "force-dynamic";
export const metadata = { title: "Caderno de leituras" };

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  const params = await searchParams;
  const currentYear = new Date().getFullYear();

  if (params?.demo === "1") {
    const demoBooks = getDemoBooks(currentYear);
    const finished = demoBooks.filter((b) => b.status === "lido");
    const reading = demoBooks.filter((b) => b.status === "lendo");
    const planned = demoBooks.filter((b) => b.status === "planejado");
    return (
      <CalendarioClient
        userEmail="demo@clubedasleitoras.local"
        userName="Leitora Demo"
        currentYear={currentYear}
        initialSummary={{
          userGoal: 12,
          totalReadThisYear: finished.length,
          readingNowThisYear: reading.length,
          plannedThisYear: planned.length,
        }}
        initialReadings={demoBooks}
      />
    );
  }

  let member;
  try {
    member = await requireMember();
  } catch {
    redirect("/login?redirect=/calendario");
  }

  let summary = undefined;
  let initialReadings: any[] = [];

  try {
    summary = await getReadingSummary(member.email, currentYear);
  } catch (error) {
    console.error("Falha ao carregar resumo do calendário:", error);
  }

  try {
    const startOfYear = `${currentYear}-01-01`;
    const rows = await executeCalendarioQuery(
      `SELECT *
       FROM reading_data
       WHERE LOWER(email) = LOWER($1)
         AND (
           year = $2
           OR LOWER(TRIM(COALESCE(status, ''))) IN ('lendo', 'reading', 'in progress', 'in-progress', 'em andamento', 'andamento', 'currently reading', 'currently-reading')
           OR (
             start_date IS NOT NULL
             AND start_date < $3
             AND (end_date IS NULL OR end_date >= $3)
             AND LOWER(COALESCE(status, '')) NOT IN ('planejado', 'planejados', 'planned', 'planning', 'quero-ler', 'quero ler', 'wishlist', 'desejado')
           )
         )
       ORDER BY year, month, start_date`,
      [member.email, currentYear, startOfYear]
    );
    initialReadings = JSON.parse(JSON.stringify(rows));
  } catch (error) {
    console.error("Falha ao pré-carregar dados do calendário:", error);
    initialReadings = [];
  }

  return (
    <CalendarioClient
      userEmail={member.email.toLowerCase()}
      userName={member.name || "Leitora"}
      currentYear={currentYear}
      initialSummary={summary}
      initialReadings={initialReadings}
    />
  );
}
