import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";
import { NextRequest } from "next/server";
import { createTask } from "@/lib/actions/actions";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

async function getUserContext(userId: string) {
  const supabase = await createClient();
  const db = supabase as any;

  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const weekStart = (() => {
    const [y, m, d] = today.split("-").map(Number);
    const base = new Date(y, m - 1, d);
    const dow = base.getDay();
    const mondayOffset = dow === 0 ? -6 : 1 - dow;
    const mon = new Date(y, m - 1, d + mondayOffset);
    return mon.toLocaleDateString("en-CA");
  })();
  const weekEnd = (() => {
    const [y, m, d] = weekStart.split("-").map(Number);
    const sun = new Date(y, m - 1, d + 6);
    return sun.toLocaleDateString("en-CA");
  })();

  const [tasksRes, goalsRes, habitsRes, projectsRes] = await Promise.all([
    db.from("tasks")
      .select("*, project:projects(name), task_tags(tag:tags(name))")
      .eq("user_id", userId)
      .eq("is_completed", false)
      .order("execution_date", { ascending: true }),
    db.from("goals")
      .select("*, goal_tasks(task:tasks(title, is_completed))")
      .eq("user_id", userId)
      .eq("status", "active"),
    db.from("habits")
      .select("*, habit_logs(*)")
      .eq("user_id", userId)
      .gte("habit_logs.logged_date", weekStart),
    db.from("projects")
      .select("id, name, color")
      .eq("user_id", userId),
  ]);

  const tasks = (tasksRes.data ?? []).map((t: any) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    execution_date: t.execution_date,
    has_time: t.has_time,
    priority_level: t.priority_level,
    energy_level: t.energy_level,
    project: t.project?.name ?? null,
    tags: (t.task_tags ?? []).map((tt: any) => tt.tag?.name).filter(Boolean),
    is_recurring: t.is_recurring,
  }));

  const todayTasks = tasks.filter((t: any) =>
    t.execution_date?.startsWith(today)
  );
  const weekTasks = tasks.filter((t: any) =>
    t.execution_date >= weekStart && t.execution_date <= weekEnd + "T23:59"
  );
  const backlog = tasks.filter((t: any) => !t.execution_date);

  const goals = (goalsRes.data ?? []).map((g: any) => ({
    id: g.id,
    title: g.title,
    description: g.description,
    deadline: g.deadline,
    is_priority: g.is_priority,
    tasks_total: (g.goal_tasks ?? []).length,
    tasks_done: (g.goal_tasks ?? []).filter((gt: any) => gt.task?.is_completed).length,
  }));

  const habits = (habitsRes.data ?? []).map((h: any) => {
    const logsThisWeek = (h.habit_logs ?? []).filter(
      (l: any) => l.logged_date >= weekStart && l.logged_date <= weekEnd
    ).length;
    return {
      id: h.id,
      title: h.title,
      target_days_per_week: h.target_days_per_week,
      done_this_week: logsThisWeek,
      done_today: (h.habit_logs ?? []).some((l: any) => l.logged_date === today),
    };
  });

  const projects = (projectsRes.data ?? []).map((p: any) => ({
    id: p.id,
    name: p.name,
  }));

  return { today, todayTasks, weekTasks, backlog, goals, habits, projects };
}

function buildSystemPrompt(ctx: Awaited<ReturnType<typeof getUserContext>>) {
  const { today, todayTasks, weekTasks, backlog, goals, habits, projects } = ctx;

  return `Você é um assistente pessoal de produtividade integrado ao sistema Routine do usuário. Você tem acesso completo aos dados do usuário e pode ajudá-lo a planejar, refletir e criar tarefas.

Hoje é ${today} (fuso horário: America/Sao_Paulo).

## Tarefas de hoje (${todayTasks.length})
${todayTasks.length === 0 ? "Nenhuma tarefa para hoje." : todayTasks.map((t: any) =>
  `- [P${t.priority_level}] ${t.title}${t.has_time ? ` às ${t.execution_date?.split("T")[1]?.slice(0,5)}` : ""}${t.project ? ` (${t.project})` : ""}${t.energy_level ? ` [${t.energy_level} energia]` : ""}`
).join("\n")}

## Tarefas desta semana (${weekTasks.length})
${weekTasks.length === 0 ? "Nenhuma tarefa esta semana." : weekTasks.map((t: any) =>
  `- [${t.execution_date?.slice(0,10)}] [P${t.priority_level}] ${t.title}${t.project ? ` (${t.project})` : ""}`
).join("\n")}

## Backlog sem data (${backlog.length} tarefas)
${backlog.slice(0, 20).map((t: any) => `- [P${t.priority_level}] ${t.title}${t.project ? ` (${t.project})` : ""}`).join("\n")}${backlog.length > 20 ? `\n... e mais ${backlog.length - 20} tarefas.` : ""}

## Metas ativas (${goals.length})
${goals.length === 0 ? "Nenhuma meta ativa." : goals.map((g: any) =>
  `- ${g.is_priority ? "🔥 " : ""}${g.title} — progresso: ${g.tasks_done}/${g.tasks_total} tarefas${g.deadline ? ` (prazo: ${g.deadline})` : ""}`
).join("\n")}

## Hábitos desta semana
${habits.length === 0 ? "Nenhum hábito cadastrado." : habits.map((h: any) =>
  `- ${h.title}: ${h.done_this_week}/${h.target_days_per_week}x feitos${h.done_today ? " ✓ feito hoje" : " (não feito hoje)"}`
).join("\n")}

## Projetos disponíveis
${projects.map((p: any) => `- ${p.name} (id: ${p.id})`).join("\n")}

## Instruções
- Responda sempre em português do Brasil
- Seja direto e prático — o usuário quer ajuda real, não papo vazio
- Quando criar tarefas, use a tool create_task
- Ao sugerir planos ou listas, use markdown simples (bullets, negrito)
- Se o usuário pedir planejamento semanal, considere os hábitos e metas ao distribuir as tarefas
- Não mencione IDs de tarefas/projetos nas respostas — use os nomes`;
}

const tools: Anthropic.Tool[] = [
  {
    name: "create_task",
    description: "Cria uma nova tarefa no sistema do usuário",
    input_schema: {
      type: "object" as const,
      properties: {
        title: { type: "string", description: "Título da tarefa" },
        description: { type: "string", description: "Descrição opcional" },
        execution_date: {
          type: "string",
          description: "Data no formato YYYY-MM-DD ou YYYY-MM-DDTHH:MM para tarefas com horário",
        },
        has_time: { type: "boolean", description: "true se execution_date inclui horário" },
        priority_level: {
          type: "number",
          description: "Prioridade: 1=urgente, 2=alta, 3=normal, 4=baixa",
        },
        project_id: { type: "string", description: "ID do projeto (use os IDs listados no contexto)" },
        energy_level: {
          type: "string",
          enum: ["high", "medium", "low"],
          description: "Nível de energia necessário",
        },
      },
      required: ["title"],
    },
  },
];

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return new Response("Não autorizado", { status: 401 });

    const { messages } = await req.json() as {
      messages: Array<{ role: "user" | "assistant"; content: string }>;
    };

    const ctx = await getUserContext(user.id);
    const systemPrompt = buildSystemPrompt(ctx);

    // Stream the response
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let fullResponse = "";
          let pendingToolUse: { id: string; name: string; input: any } | null = null;

          const response = await anthropic.messages.create({
            model: "claude-sonnet-4-6",
            max_tokens: 1024,
            system: systemPrompt,
            tools,
            messages,
            stream: true,
          });

          for await (const event of response) {
            if (event.type === "content_block_delta") {
              if (event.delta.type === "text_delta") {
                fullResponse += event.delta.text;
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: "text", text: event.delta.text })}\n\n`)
                );
              }
            }

            if (event.type === "content_block_start") {
              if (event.content_block.type === "tool_use") {
                pendingToolUse = {
                  id: event.content_block.id,
                  name: event.content_block.name,
                  input: {},
                };
              }
            }

            if (event.type === "content_block_delta") {
              if (event.delta.type === "input_json_delta" && pendingToolUse) {
                // Accumulate JSON — will be complete at message_stop
              }
            }

            if (event.type === "message_delta" && event.delta.stop_reason === "tool_use") {
              // Tool use detected — get full message to extract input
            }

            if (event.type === "message_stop") {
              // If there was tool use, re-fetch non-streaming to get full input
              if (pendingToolUse) {
                const fullMsg = await anthropic.messages.create({
                  model: "claude-sonnet-4-6",
                  max_tokens: 1024,
                  system: systemPrompt,
                  tools,
                  messages,
                });

                for (const block of fullMsg.content) {
                  if (block.type === "tool_use" && block.name === "create_task") {
                    const input = block.input as any;
                    const result = await createTask({
                      title: input.title,
                      description: input.description,
                      execution_date: input.execution_date,
                      has_time: input.has_time ?? !!input.execution_date?.includes("T"),
                      priority_level: input.priority_level ?? 3,
                      project_id: input.project_id,
                      energy_level: input.energy_level,
                    });

                    if (result?.error) {
                      controller.enqueue(
                        encoder.encode(`data: ${JSON.stringify({ type: "tool_result", success: false, error: result.error })}\n\n`)
                      );
                    } else {
                      controller.enqueue(
                        encoder.encode(`data: ${JSON.stringify({ type: "tool_result", success: true, task_title: input.title })}\n\n`)
                      );

                      // Follow-up message confirming the action
                      const followUp = await anthropic.messages.create({
                        model: "claude-sonnet-4-6",
                        max_tokens: 256,
                        system: systemPrompt,
                        tools,
                        messages: [
                          ...messages,
                          { role: "assistant", content: fullMsg.content },
                          {
                            role: "user",
                            content: [{
                              type: "tool_result",
                              tool_use_id: block.id,
                              content: `Tarefa "${input.title}" criada com sucesso.`,
                            }],
                          },
                        ],
                      });

                      for (const b of followUp.content) {
                        if (b.type === "text") {
                          controller.enqueue(
                            encoder.encode(`data: ${JSON.stringify({ type: "text", text: b.text })}\n\n`)
                          );
                        }
                      }
                    }
                  }
                }
              }
            }
          }

          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`));
          controller.close();
        } catch (err: any) {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "error", message: err.message })}\n\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
