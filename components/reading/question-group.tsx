"use client";

import { FlagIcon } from "lucide-react";
import { cn } from "cn";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import type { AttemptAnswers } from "@/lib/attempts/types";
import type { ContentOption } from "@/lib/content/schema";
import type { PublicGroup, PublicQuestion } from "@/lib/content/public";
import type { Dictionary } from "@/lib/i18n";
import { format } from "@/lib/i18n";
import { parseContext, type ContextLine, type ContextPiece } from "@/lib/reading/context";
import { toggleLetter } from "@/lib/reading/answers";

type Props = {
  t: Dictionary["test"];
  group: PublicGroup;
  answers: AttemptAnswers;
  flags: number[];
  onAnswer: (key: string, value: string | string[]) => void;
  onToggleFlag: (number: number) => void;
};

/** One group of questions, e.g. "Questions 1–5: True / False / Not Given". */
export function QuestionGroup({ t, group, answers, flags, onAnswer, onToggleFlag }: Props) {
  const first = group.questions[0]?.number ?? 0;
  const last = group.questions[group.questions.length - 1]?.number ?? first;
  const headingId = `group-${first}`;
  const shared = { t, answers, flags, onAnswer, onToggleFlag };

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 border-b pb-6 last:border-b-0">
      <header className="flex flex-col gap-1">
        <h3 id={headingId} className="font-semibold">
          {first === last ? format(t.navQuestion, { n: first }) : format(t.questionsRange, { from: first, to: last })}
        </h3>
        <p className="text-muted-foreground">{group.instructions}</p>
        {group.wordLimit && (
          <p className="font-medium">
            {format(group.wordLimit.allowNumber ? t.wordLimitNumber : t.wordLimit, { n: group.wordLimit.maxWords })}
          </p>
        )}
      </header>

      {group.imageUrl && (
        // Content images come from signed storage URLs of unknown size, so next/image can't optimise them.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={group.imageUrl}
          alt={format(t.diagramAlt, { from: first, to: last })}
          className="h-auto max-w-full rounded-lg border bg-white"
        />
      )}

      {group.options && group.mode === "choice" && !isFixedChoice(group) && <OptionsBox t={t} options={group.options} />}

      {group.mode === "multi_choice" ? (
        <MultiChoice group={group} {...shared} />
      ) : group.context ? (
        <ContextQuestions group={group} {...shared} />
      ) : (
        <ol className="flex flex-col gap-5">
          {group.questions.map((q) => (
            <QuestionRow key={q.number} question={q} group={group} {...shared} />
          ))}
        </ol>
      )}
    </section>
  );
}

function isFixedChoice(group: PublicGroup) {
  return group.type === "tfng" || group.type === "ynng";
}

function OptionsBox({ t, options }: { t: Dictionary["test"]; options: ContentOption[] }) {
  return (
    <div className="rounded-lg border bg-muted/40 p-3">
      <p className="mb-2 text-sm font-medium">{t.options}</p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
        {options.map((o) => (
          <div key={o.key} className="contents">
            <dt className="font-semibold">{o.key}</dt>
            <dd>{o.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

type Shared = Omit<Props, "group">;

function FlagButton({ t, number, flags, onToggleFlag }: Pick<Shared, "t" | "flags" | "onToggleFlag"> & { number: number }) {
  const flagged = flags.includes(number);
  return (
    <button
      type="button"
      aria-pressed={flagged}
      onClick={() => onToggleFlag(number)}
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-md border text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        flagged && "border-amber-600 bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100",
      )}
    >
      <FlagIcon aria-hidden className="size-4" />
      <span className="sr-only">
        {flagged ? t.unflag : t.flag} ({format(t.navQuestion, { n: number })})
      </span>
    </button>
  );
}

function QuestionRow({ question, group, ...shared }: Shared & { question: PublicQuestion; group: PublicGroup }) {
  const { t, answers, onAnswer } = shared;
  const key = String(question.number);
  const value = typeof answers[key] === "string" ? (answers[key] as string) : "";
  const inputId = `answer-${question.number}`;
  const labelId = `qtext-${question.number}`;
  const options = question.options ?? group.options;

  return (
    <li data-question={question.number} className="flex flex-col gap-2">
      <div className="flex items-start gap-2">
        <span className="min-w-7 rounded-md bg-muted px-1.5 py-0.5 text-center font-semibold tabular-nums">
          {question.number}
        </span>
        <p id={labelId} className="flex-1 pt-0.5">
          {question.text}
        </p>
        <FlagButton number={question.number} {...shared} />
      </div>

      {group.mode === "text" || !options ? (
        <Input
          id={inputId}
          value={value}
          onChange={(e) => onAnswer(key, e.target.value)}
          aria-label={format(t.answerLabel, { n: question.number })}
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          className="max-w-xs"
        />
      ) : isFixedChoice(group) || question.options ? (
        <fieldset aria-labelledby={labelId} className="flex flex-col gap-1">
          {options.map((o, index) => (
            <label key={o.key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted">
              <input
                id={index === 0 ? inputId : undefined}
                type="radio"
                name={`q-${question.number}`}
                value={o.key}
                checked={value === o.key}
                onChange={() => onAnswer(key, o.key)}
                className="size-4 accent-primary"
              />
              <span>{o.key === o.text ? o.text : <><strong>{o.key}</strong> {o.text}</>}</span>
            </label>
          ))}
        </fieldset>
      ) : (
        <NativeSelect
          id={inputId}
          value={value}
          onChange={(e) => onAnswer(key, e.target.value)}
          aria-label={format(t.answerLabel, { n: question.number })}
          className="max-w-xs"
        >
          <NativeSelectOption value="">{t.selectPlaceholder}</NativeSelectOption>
          {options.map((o) => (
            <NativeSelectOption key={o.key} value={o.key}>
              {o.key}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      )}
    </li>
  );
}

function MultiChoice({ group, ...shared }: Shared & { group: PublicGroup }) {
  const { t, answers, onAnswer } = shared;
  const firstNumber = group.questions[0]?.number ?? 0;
  const key = String(firstNumber);
  const chosen = Array.isArray(answers[key]) ? (answers[key] as string[]) : [];
  const choose = group.choose ?? group.questions.length;
  const options = group.options ?? group.questions[0]?.options ?? [];
  const legendId = `choose-${firstNumber}`;

  return (
    <div data-question={firstNumber} className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <p id={legendId} className="flex-1 font-medium">
          {format(t.chooseN, { n: choose })}
        </p>
        {group.questions.map((q) => (
          <FlagButton key={q.number} number={q.number} {...shared} />
        ))}
      </div>
      <fieldset aria-labelledby={legendId} className="flex flex-col gap-1">
        {options.map((o, index) => {
          const checked = chosen.includes(o.key);
          return (
            <label key={o.key} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 hover:bg-muted">
              <input
                id={index === 0 ? `answer-${firstNumber}` : undefined}
                type="checkbox"
                checked={checked}
                disabled={!checked && chosen.length >= choose}
                onChange={() => onAnswer(key, toggleLetter(chosen, o.key, choose))}
                className="size-4 accent-primary"
              />
              <span>
                <strong>{o.key}</strong> {o.text}
              </span>
            </label>
          );
        })}
      </fieldset>
    </div>
  );
}

function ContextQuestions({ group, ...shared }: Shared & { group: PublicGroup }) {
  const lines = parseContext(group.context ?? "");
  const blocks = groupRows(lines);
  const inContext = new Set(lines.flatMap(gapsOf));
  const outside = group.questions.filter((q) => !inContext.has(q.number));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2 rounded-lg border p-3 leading-loose">
        {blocks.map((block, i) =>
          block.kind === "table" ? (
            <div key={i} className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <tbody>
                  {block.rows.map((row, r) => (
                    <tr key={r} className="border-b last:border-b-0">
                      {row.map((cell, c) => {
                        const Cell = r === 0 ? "th" : "td";
                        return (
                          <Cell key={c} className="border px-2 py-1 align-top">
                            <Pieces pieces={cell} {...shared} />
                          </Cell>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p key={i}>
              <Pieces pieces={block.pieces} {...shared} />
            </p>
          ),
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>{shared.t.flag}:</span>
        {group.questions
          .filter((q) => inContext.has(q.number))
          .map((q) => (
            <span key={q.number} className="inline-flex items-center gap-1">
              {q.number}
              <FlagButton number={q.number} {...shared} />
            </span>
          ))}
      </div>
      {outside.length > 0 && (
        <ol className="flex flex-col gap-5">
          {outside.map((q) => (
            <QuestionRow key={q.number} question={q} group={group} {...shared} />
          ))}
        </ol>
      )}
    </div>
  );
}

type Block = { kind: "line"; pieces: ContextPiece[] } | { kind: "table"; rows: ContextPiece[][][] };

function groupRows(lines: ContextLine[]): Block[] {
  const blocks: Block[] = [];
  for (const line of lines) {
    const last = blocks[blocks.length - 1];
    if (line.kind === "row") {
      if (last?.kind === "table") last.rows.push(line.cells);
      else blocks.push({ kind: "table", rows: [line.cells] });
    } else {
      blocks.push({ kind: "line", pieces: line.pieces });
    }
  }
  return blocks;
}

function gapsOf(line: ContextLine): number[] {
  const pieces = line.kind === "row" ? line.cells.flat() : line.pieces;
  return pieces.flatMap((p) => (p.kind === "gap" ? [p.number] : []));
}

function Pieces({ pieces, t, answers, onAnswer }: Shared & { pieces: ContextPiece[] }) {
  return (
    <>
      {pieces.map((piece, i) => {
        if (piece.kind === "text") return <span key={i}>{piece.text}</span>;
        const key = String(piece.number);
        const value = typeof answers[key] === "string" ? (answers[key] as string) : "";
        return (
          <span key={i} data-question={piece.number} className="inline-flex items-center gap-1 align-middle">
            <span className="text-sm font-semibold tabular-nums" aria-hidden>
              {piece.number}
            </span>
            <Input
              id={`answer-${piece.number}`}
              value={value}
              onChange={(e) => onAnswer(key, e.target.value)}
              aria-label={format(t.answerLabel, { n: piece.number })}
              autoComplete="off"
              spellCheck={false}
              maxLength={100}
              className="inline-block h-9 w-36"
            />
          </span>
        );
      })}
    </>
  );
}
