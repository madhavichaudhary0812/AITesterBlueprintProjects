import { PageHeader } from "@/components/PageHeader";

const FUTURE_WORK = [
  {
    title: "Browser job-capture extension",
    description: "Save a role from a job board without copying every field by hand. You will be able to review the captured details before adding them to your tracker.",
  },
  {
    title: "Company research workspace",
    description: "Collect company notes, hiring-team details, and all related applications in one view. This section is planned; current company links remain available from each job record.",
  },
  {
    title: "Guided QA interview practice",
    description: "Turn the private question bank into structured practice sessions for Senior QA, SDET, and QA Architect roles. For now, use the sample questions and keep your own answers private.",
  },
];

export default function FutureGoalsPage() {
  return (
    <section className="view feature-page">
      <PageHeader title="Future Goals" sub="A short roadmap of portal features that are not available yet." />
      <div className="future-goals-grid">
        {FUTURE_WORK.map((item, index) => (
          <article className="card future-goal-card" key={item.title}>
            <span className="chip">Planned · {String(index + 1).padStart(2, "0")}</span>
            <h2>{item.title}</h2>
            <p className="sub">{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
