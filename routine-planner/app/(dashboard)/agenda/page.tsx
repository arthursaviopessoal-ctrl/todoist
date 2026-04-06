import { getAgendaData } from "@/lib/actions/actions";
import { AgendaView } from "@/components/agenda/AgendaView";

function getMonday(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export default async function AgendaPage() {
  const weekStart = getMonday(new Date());
  const { isConnected, events, tasks } = await getAgendaData(weekStart.toISOString());

  return (
    <div className="h-full">
      <AgendaView
        isConnected={isConnected}
        initialEvents={events}
        initialTasks={tasks}
        initialWeekStart={weekStart.toISOString()}
      />
    </div>
  );
}
