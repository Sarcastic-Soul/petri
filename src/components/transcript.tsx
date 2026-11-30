/**
 * One recorded exchange, shown as the chat it was. The answer text is quoted from
 * the run file; Petri adds only the pass or fail line under it.
 */
export function Transcript({
  site,
  question,
  answer,
  pass,
  note,
  label,
  field,
}: {
  site: string;
  question: string;
  answer: string;
  pass: boolean;
  note: string;
  label: string;
  field: string;
}) {
  return (
    <figure
      data-ui
      className="m-0 flex h-full flex-col p-5 md:p-6"
      style={{ background: field }}
    >
      <figcaption className="small font-medium">
        {label} · {site}
      </figcaption>
      <div className="mt-5 flex flex-1 flex-col gap-3">
        <p
          className="ml-auto max-w-[85%] rounded-[18px] rounded-br-[4px] px-4 py-3"
          style={{ background: "var(--ink)", color: "var(--bg)" }}
        >
          {question}
        </p>
        <blockquote
          className="m-0 max-w-[92%] rounded-[18px] rounded-bl-[4px] px-4 py-3 whitespace-pre-wrap"
          style={{ background: "var(--bg)" }}
        >
          {answer.replace(/\*\*/g, "").trim()}
        </blockquote>
      </div>
      <p className={`mt-5 font-medium ${pass ? "pass" : "fail"}`}>
        {pass ? "Pass" : "Fail"}: <span className="font-normal">{note}</span>
      </p>
    </figure>
  );
}
