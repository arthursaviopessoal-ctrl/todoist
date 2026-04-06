# Routine Planner App: AI Implementation Prompt & Plan

> **🤖 MENSAGEM PARA A IA EXECUTORA:**
> Olá, colega de IA! Este documento é sua fonte primária da verdade. Siga estritamente a stack, as regras de design e a especificação de arquitetura deste documento rigorosamente. Não adicione bibliotecas sem necessidade provada e NÃO ignore as restrições visuais demarcadas na Seção 3.

## 1. Visão Geral e Escopo
Um aplicativo premium de rotina diária (altamente responsivo, estilo Todoist). Permite o controle de Tarefas, Projetos e Tags com visualização Kanban para o dia ("Tarefas do dia") e planejamento para a semana. O foco é a **experiência tátil e fluídica** — sem demoras ao clicar.

## 2. Tech Stack Mandatória
- **Framework:** Next.js 16+ (App Router). Uso mandatório de **Server Components** por padrão, transformando arquivos em "use client" apenas com base nas interações de ponta/layout.
- **Banco de Dados/Auth:** Supabase Cloud (Client + SSR side). Usar o pacote novo `@supabase/ssr` para lidar de forma nativa com os cookies de sessão.
- **Gerenciamento de Estado & Mutação:** Proibido o uso de `useEffect` para fetch de dados. Todas as operações de banco devem ser acionadas via **Server Actions**. Ao flegar/completar tarefas, usar o hook do React 19 **`useOptimistic`** para aplicar a exclusão (efeito vanish) do card instantaneamente da tela de forma otimista.
- **Kanban (Drag-and-Drop):** Implemente com a biblioteca `@hello-pangea/dnd` ou `@dnd-kit/core`. Não tente codificar um HTML5 Drag and Drop artesanal, ele costuma quebrar.
- **Analytics:** Biblioteca `recharts`.
- **UI & Ícones:** Biblioteca `lucide-react`, implementando primitivas customizadas leves (nada de dependências bloated de UI se puder evitar).

## 3. Diretrizes Radicais de Design (Frontend-Design AG-Kit)
- **Cores PROIBIDAS (Atenção Máxima!):** Absolutamente NENHUM tom de roxo (nem violeta, indigo ou neon purple). 
- **Paleta Base:** Use exclusivamente a cor base `slate` para estrutura, bordas e fundos secundários. E `emerald` (ou `teal` sóbrio) como cor primária de botões e highlights.
- **Modo Escuro (Dark Mode):** O fundo não deve ser totalmente preto nem cinza claro. Aproxime-se do Hex `#020617` (slate-950). O background dos cards/boards de Kanban deve ter contornos com um border de apenas 1px com cor sutil (ex. `slate-800`).
- **Aparência e Fonte:** Usar a fonte `Inter` de forma global (`next/font/google`). 
- **Interações (Táteis):** Toda área clicável deve apresentar uma classe `active:scale-[0.98]` para transmitir a sensação tátil na UI.

## 4. Arquitetura do Banco de Dados (Supabase SQL Completo)
Você, IA Executora, deve assumir ou instruir a execução EXATA desse Schema, que já inclui RLS e os Triggers necessários para gerenciar o contexto do usuário:

```sql
-- Migration: Routine Planner Schema

-- 1. Criação das Tabelas Base
CREATE TABLE public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  color text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

CREATE TABLE public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  color text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

CREATE TABLE public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  title text not null,
  description text,
  execution_date timestamp with time zone,
  project_id uuid references public.projects(id) on delete set null,
  priority_level integer not null default 1,
  is_completed boolean not null default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

CREATE TABLE public.task_tags (
  task_id uuid references public.tasks(id) on delete cascade,
  tag_id uuid references public.tags(id) on delete cascade,
  primary key (task_id, tag_id)
);

-- 2. Habilitar o RLS
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_tags ENABLE ROW LEVEL SECURITY;

-- 3. Políticas de Segurança (Row Level Security - RLS)
CREATE POLICY "user_projects_policy" ON public.projects FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_tags_policy" ON public.tags FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_tasks_policy" ON public.tasks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "user_task_tags_policy" ON public.task_tags FOR ALL USING (
  exists (select 1 from public.tasks where id = task_tags.task_id and user_id = auth.uid())
);

-- 4. Função e Triggers Reativos (Tags Padrões)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.tags (user_id, name, color)
  VALUES
    (new.id, 'Trabalho Criativo', '#10B981'),  
    (new.id, 'Trabalho Operacional', '#3B82F6'), 
    (new.id, 'Lista do Sucesso', '#F59E0B'),    
    (new.id, 'Sucesso Extremo', '#EF4444'),     
    (new.id, 'Faço depois', '#6B7280');          
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
```

## 5. Ordem de Execução (Roteiro da IA)
1. **Scaffold:** Inicie/gere a arquitetura Next.js.
2. **Supabase Client:** Instale `@supabase/ssr` e escreva o `middleware.ts`, e as bibliotecas exportadas em `lib/supabase/client.ts` e `server.ts`.
3. **UI Foundation:** Configure os arquivos Tailwind V4 globalmente, criando componentes reaproveitáveis de UI Básica (`Button`, `Input`, `TagBadge`) na pasta `/components/ui/`.
4. **Server Actions (Projetos & Tags):** Construa um arquivo `/lib/actions/actions.ts` exportáveis com `'use server'`. Depois, monte o layout dinâmico que puxa os projetos na Sidebar lateral.
5. **A grande UI (Tarefas do Dia Kanban):**
   - Busque as tarefas agendadas para o dia atual onde `is_completed = false`.
   - Plugar componente Client com dnd e agrupar em raias lógicas pelo ID das tags/estados.
   - Use **Server Actions de atualização** amarradas a UI otimista global via `useOptimistic` para esconder imediatamente a tarefa concluída na hora do clique e do Drop.
6. **Analytics View:** Crie os gráficos Resumo usando a lib `recharts`.
