create type public.course_level as enum ('Beginner', 'Intermediate', 'Advanced');
create type public.lesson_kind as enum ('text', 'video', 'resource', 'exercise', 'quiz');
create type public.enrollment_access as enum ('open', 'approval', 'team');

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  subtitle text not null,
  description text not null,
  category text not null,
  level public.course_level not null default 'Beginner',
  duration_minutes integer not null default 60,
  price_cents integer not null default 0,
  instructor_name text not null,
  instructor_role text not null,
  art_key text not null default 'lime',
  skills text[] not null default '{}',
  enrollment_access public.enrollment_access not null default 'open',
  certificate_enabled boolean not null default true,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.courses to anon;
grant select, insert, update, delete on public.courses to authenticated;
grant all on public.courses to service_role;
alter table public.courses enable row level security;
create policy "Published courses are public" on public.courses for select to anon using (published = true);
create policy "Published courses are readable by members" on public.courses for select to authenticated using (published = true);

create table public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  eyebrow text not null,
  description text not null,
  outcome text not null,
  level public.course_level not null default 'Beginner',
  art_key text not null default 'lime',
  published boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.learning_paths to anon;
grant select, insert, update, delete on public.learning_paths to authenticated;
grant all on public.learning_paths to service_role;
alter table public.learning_paths enable row level security;
create policy "Published paths are public" on public.learning_paths for select to anon using (published = true);
create policy "Published paths are readable by members" on public.learning_paths for select to authenticated using (published = true);

create table public.path_courses (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  position integer not null,
  required boolean not null default true,
  unique(path_id, course_id),
  unique(path_id, position)
);
grant select on public.path_courses to anon;
grant select, insert, update, delete on public.path_courses to authenticated;
grant all on public.path_courses to service_role;
alter table public.path_courses enable row level security;
create index path_courses_path_idx on public.path_courses(path_id, position);
create index path_courses_course_idx on public.path_courses(course_id);
create policy "Public path courses" on public.path_courses for select to anon using (exists (select 1 from public.learning_paths p where p.id = path_id and p.published = true));
create policy "Members read path courses" on public.path_courses for select to authenticated using (exists (select 1 from public.learning_paths p where p.id = path_id and p.published = true));

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  summary text not null,
  kind public.lesson_kind not null default 'text',
  position integer not null,
  duration_minutes integer not null default 10,
  content jsonb not null default '{}',
  is_preview boolean not null default false,
  published boolean not null default true,
  unique(course_id, position)
);
grant select on public.lessons to anon;
grant select, insert, update, delete on public.lessons to authenticated;
grant all on public.lessons to service_role;
alter table public.lessons enable row level security;
create index lessons_course_idx on public.lessons(course_id, position);
create policy "Preview lessons are public" on public.lessons for select to anon using (published = true and is_preview = true and exists (select 1 from public.courses c where c.id = course_id and c.published = true));
create policy "Members read published lessons" on public.lessons for select to authenticated using (published = true and exists (select 1 from public.courses c where c.id = course_id and c.published = true));

create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  description text not null,
  host_name text not null,
  session_type text not null default 'Workshop',
  starts_at timestamptz not null,
  duration_minutes integer not null default 60,
  capacity integer not null default 50,
  meeting_provider text not null default 'Elevate Live',
  meeting_url text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);
grant select on public.live_sessions to anon;
grant select, insert, update, delete on public.live_sessions to authenticated;
grant all on public.live_sessions to service_role;
alter table public.live_sessions enable row level security;
create index live_sessions_start_idx on public.live_sessions(starts_at);
create index live_sessions_course_idx on public.live_sessions(course_id);
create policy "Public session details" on public.live_sessions for select to anon using (published = true);
create policy "Member session details" on public.live_sessions for select to authenticated using (published = true);

create table public.badges (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null,
  icon text not null default 'award',
  art_key text not null default 'lime'
);
grant select on public.badges to anon;
grant select, insert, update, delete on public.badges to authenticated;
grant all on public.badges to service_role;
alter table public.badges enable row level security;
create policy "Badges are public" on public.badges for select to anon using (true);
create policy "Members read badges" on public.badges for select to authenticated using (true);

create table public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  percent_off integer not null,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
grant all on public.coupons to service_role;
alter table public.coupons enable row level security;

insert into public.courses (slug, title, subtitle, description, category, level, duration_minutes, price_cents, instructor_name, instructor_role, art_key, skills, published) values
('product-strategy-foundations', 'Product Strategy Foundations', 'Turn ambiguity into a clear product direction.', 'Learn to frame customer problems, assess opportunities and build a practical product strategy you can defend.', 'Product', 'Beginner', 360, 12900, 'Maya Chen', 'Product strategist', 'lime', array['Discovery','Opportunity mapping','Roadmapping'], true),
('research-that-changes-decisions', 'Research That Changes Decisions', 'Plan interviews and turn evidence into action.', 'A practical research course covering interview design, synthesis and communicating insight to busy teams.', 'Research', 'Intermediate', 300, 14900, 'Theo Bennett', 'Research lead', 'violet', array['Interviewing','Synthesis','Storytelling'], true),
('data-storytelling-for-operators', 'Data Storytelling for Operators', 'Make the numbers mean something.', 'Move from dashboards to decisions with clear analysis, purposeful charts and persuasive narratives.', 'Data', 'Intermediate', 240, 9900, 'Priya Raman', 'Analytics consultant', 'orange', array['Analysis','Visualisation','Presentation'], true),
('freelance-business-systems', 'Freelance Business Systems', 'Build a calm, repeatable independent practice.', 'Shape your offer, price projects, qualify leads and create an operating rhythm that protects your time.', 'Business', 'Beginner', 270, 11900, 'Jonah Williams', 'Independent consultant', 'blue', array['Positioning','Pricing','Client operations'], true),
('facilitating-working-sessions', 'Facilitating Working Sessions', 'Lead rooms where real decisions happen.', 'Design and facilitate workshops that create alignment, surface useful conflict and end with clear commitments.', 'Leadership', 'Intermediate', 210, 8900, 'Amara Okafor', 'Facilitation coach', 'pink', array['Facilitation','Decision design','Conflict navigation'], true),
('ai-workflows-with-judgement', 'AI Workflows with Judgement', 'Use AI deliberately, not automatically.', 'Design reliable AI-assisted workflows with clear review points, useful evaluation and responsible data handling.', 'Technology', 'Advanced', 330, 15900, 'Elena Rossi', 'AI product advisor', 'lime', array['Workflow design','Evaluation','AI governance'], true);

insert into public.learning_paths (slug, title, eyebrow, description, outcome, level, art_key) values
('beginner-to-product-strategist', 'Beginner to Product Strategist', 'SIGNATURE PATH · 3 COURSES', 'A guided route from customer discovery to a product strategy you can present with confidence.', 'A complete strategy case study, three verified course certificates and a Product Strategist credential.', 'Beginner', 'lime'),
('independent-consultant-blueprint', 'Independent Consultant Blueprint', 'BUSINESS PATH · 3 COURSES', 'Build the expertise and operating system for a sustainable independent practice.', 'A clear offer, repeatable client workflow and a portfolio-ready engagement plan.', 'Beginner', 'orange'),
('research-to-influence', 'Research to Influence', 'PROFESSIONAL PATH · 3 COURSES', 'Connect rigorous research with the analysis and facilitation skills that move decisions.', 'A research portfolio and the confidence to lead evidence-based working sessions.', 'Intermediate', 'violet');

insert into public.path_courses (path_id, course_id, position)
select p.id, c.id, x.position from public.learning_paths p join (values
('beginner-to-product-strategist','research-that-changes-decisions',1),
('beginner-to-product-strategist','product-strategy-foundations',2),
('beginner-to-product-strategist','data-storytelling-for-operators',3),
('independent-consultant-blueprint','freelance-business-systems',1),
('independent-consultant-blueprint','facilitating-working-sessions',2),
('independent-consultant-blueprint','ai-workflows-with-judgement',3),
('research-to-influence','research-that-changes-decisions',1),
('research-to-influence','data-storytelling-for-operators',2),
('research-to-influence','facilitating-working-sessions',3)
) as x(path_slug, course_slug, position) on x.path_slug = p.slug join public.courses c on c.slug = x.course_slug;

insert into public.lessons (course_id, title, summary, kind, position, duration_minutes, content, is_preview)
select c.id, x.title, x.summary, x.kind::public.lesson_kind, x.position, x.duration, x.content::jsonb, x.preview from public.courses c join (values
('product-strategy-foundations','Welcome: strategy is a set of choices','Meet your instructor and map the route from insight to strategic choice.','video',1,12,'{"videoUrl":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","body":"Strategy is not a longer roadmap. It is a coherent set of choices about where to play and how to win. In this course you will build those choices from evidence."}',true),
('product-strategy-foundations','Frame a problem worth solving','Use a practical framing canvas to separate symptoms from customer problems.','text',2,24,'{"body":"A useful problem statement names the person, the situation, the struggle and the consequence. Avoid embedding your preferred solution. Start with: When [situation], [person] struggles to [progress], which causes [consequence].\n\nStrong frames are specific enough to guide discovery and open enough to allow unexpected solutions."}',false),
('product-strategy-foundations','Download the opportunity canvas','A printable canvas for capturing evidence, assumptions and open questions.','resource',3,8,'{"resourceName":"Elevate-opportunity-canvas.txt","body":"OPPORTUNITY CANVAS\n\nCustomer and situation:\nObserved struggle:\nEvidence so far:\nBusiness consequence:\nRiskiest assumption:\nNext learning step:"}',false),
('product-strategy-foundations','Map the opportunity space','Turn your research notes into clusters and choose a promising opportunity.','exercise',4,35,'{"prompt":"Draft three opportunity statements from a product you know. For each, list one piece of evidence and one assumption.","placeholder":"When... we observed... which suggests an opportunity to..."}',false),
('product-strategy-foundations','Knowledge check: strategic choices','Check that you can distinguish a strategy from a list of features.','quiz',5,10,'{"questions":[{"question":"Which statement is a strategic choice?","options":["Add every requested feature","Serve independent consultants with a lightweight client workflow","Increase revenue","Hold a weekly roadmap meeting"],"answer":1},{"question":"What makes an opportunity statement useful?","options":["It names a solution immediately","It is broad enough for any customer","It connects evidence, struggle and consequence","It includes a revenue target only"],"answer":2}]}',false),
('product-strategy-foundations','Build your strategy on a page','Bring your choices together and request structured instructor feedback.','exercise',6,45,'{"prompt":"Complete a one-page strategy covering audience, problem, advantage, strategic choices and measures.","placeholder":"My strategy on a page...","graded":true}',false),
('research-that-changes-decisions','Research begins with a decision','Choose a research question that can change what your team does next.','video',1,15,'{"videoUrl":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","body":"Useful research starts before the interview guide. Name the decision, the evidence gap and what would make you change course."}',true),
('research-that-changes-decisions','Design a neutral interview guide','Write questions that surface real behaviour instead of polite opinions.','text',2,25,'{"body":"Ask about the last real occasion, not a hypothetical future. Replace Would you use this? with Tell me about the last time you tried to solve this. Follow actions, workarounds and consequences."}',false),
('research-that-changes-decisions','Interview guide review','Submit your guide for structured peer or instructor feedback.','exercise',3,40,'{"prompt":"Write five neutral interview prompts and one follow-up for each.","placeholder":"1. Tell me about the last time...","graded":true}',false),
('freelance-business-systems','Define a useful, specific offer','Connect your strongest capability to a client problem with clear value.','video',1,18,'{"videoUrl":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","body":"A strong independent offer makes the client, problem and intended outcome easy to understand. Specific does not mean small; it means recognisable."}',true),
('freelance-business-systems','Price the engagement, not your worth','Compare fixed, retainer and value-aware pricing without reducing your work to hours.','text',2,30,'{"body":"Price is a business decision, not a measure of personal value. Define scope, responsibilities, revision boundaries and the conditions that change the fee."}',false),
('data-storytelling-for-operators','Start with the decision','A chart is only useful when its purpose and audience are clear.','video',1,14,'{"videoUrl":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","body":"Before choosing a chart, write the sentence your audience should be able to say after seeing it."}',true),
('facilitating-working-sessions','Design for the decision','Plan the outcome, participants and decision rule before the agenda.','video',1,16,'{"videoUrl":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","body":"A workshop is not a meeting with sticky notes. It is a deliberately designed path to an outcome."}',true),
('ai-workflows-with-judgement','Choose where AI belongs','Map automation, assistance and human review across a real workflow.','video',1,20,'{"videoUrl":"https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4","body":"Reliable AI workflows begin with task boundaries and consequences, not tools."}',true)
) as x(course_slug, title, summary, kind, position, duration, content, preview) on x.course_slug = c.slug;

insert into public.live_sessions (course_id, title, description, host_name, session_type, starts_at, duration_minutes, capacity) select id, 'Strategy critique: bring your one-pager', 'A small-group working session with live instructor critique and practical next steps.', 'Maya Chen', 'Workshop', '2026-12-18T16:00:00Z', 75, 18 from public.courses where slug = 'product-strategy-foundations';
insert into public.live_sessions (title, description, host_name, session_type, starts_at, duration_minutes, capacity) values
('Ask anything: building an independent practice', 'Bring questions about positioning, pricing, clients and sustainable routines.', 'Jonah Williams', 'Q&A', '2026-12-21T15:00:00Z', 60, 60),
('Research synthesis studio', 'Turn a set of raw notes into clear themes in this guided working session.', 'Theo Bennett', 'Virtual class', '2027-01-07T17:30:00Z', 90, 24);

insert into public.badges (slug, name, description, icon, art_key) values
('first-steps','First steps','Completed your first lesson.','sparkles','lime'),
('consistent-learner','Consistent learner','Learned on three separate days.','flame','orange'),
('feedback-champion','Feedback champion','Contributed constructive feedback in a cohort.','messages-square','violet'),
('path-finisher','Path finisher','Completed every required course in a learning path.','trophy','blue');

insert into public.coupons (code, percent_off, expires_at) values ('WELCOME20', 20, '2027-12-31T23:59:59Z');