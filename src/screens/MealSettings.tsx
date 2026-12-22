import { Section } from '../components/ui';
import { textOn } from '../lib/colors';
import { WEEKDAY_LETTERS } from '../lib/dates';
import { useStore } from '../lib/store';
import type { MealStatus } from '../lib/types';

const NEXT: Record<MealStatus, MealStatus> = { ja: 'nee', nee: 'misschien', misschien: 'later', later: 'ja' };
const SHORT: Record<MealStatus, string> = { ja: '✓', nee: '✕', misschien: '?', later: '⏱' };

export function MealSettings() {
  return (
    <>
      <Patterns />
      <Guests />
    </>
  );
}

function Patterns() {
  const s = useStore();
  return (
    <Section title="Vast weekpatroon" hint="Standaard mee-eten per weekdag. Per datum pas je het aan in het rooster. Tik om te wisselen.">
      <div className="overflow-x-auto rounded-2xl bg-stone-50 p-2 dark:bg-stone-800/60">
        <table className="w-full border-separate border-spacing-x-0.5 border-spacing-y-1 text-center text-sm">
          <thead>
            <tr>
              <th />
              {WEEKDAY_LETTERS.map((d) => <th key={d} className="font-medium text-stone-500">{d}</th>)}
            </tr>
          </thead>
          <tbody>
            {s.residents.map((p) => (
              <tr key={p.id}>
                <td className="pr-2 text-left font-medium whitespace-nowrap">{p.name}</td>
                {WEEKDAY_LETTERS.map((_, i) => {
                  const st: MealStatus = p.pattern?.[i] ?? 'ja';
                  return (
                    <td key={i}>
                      <button
                        onClick={() => {
                          const pattern = [...(p.pattern ?? Array(7).fill('ja'))] as MealStatus[];
                          pattern[i] = NEXT[st];
                          void s.updatePerson(p.id, { pattern });
                        }}
                        className={`h-9 w-full min-w-7 rounded-xl text-sm font-semibold transition ${st === 'nee' ? 'bg-stone-200 text-stone-400 dark:bg-stone-700' : ''}`}
                        style={st === 'nee' ? undefined : st === 'ja' ? { background: p.color, color: textOn(p.color) } : { border: `2px dashed ${p.color}`, color: p.color }}
                        aria-label={`${p.name} ${WEEKDAY_LETTERS[i]}: ${st}`}
                      >
                        {SHORT[st]}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Guests() {
  const s = useStore();
  if (!s.guests.length) return null;
  return (
    <Section title="Onthouden gasten" hint="Namen die eerder hebben meegegeten. Ze verschijnen als suggestie.">
      <div className="flex flex-wrap gap-2">
        {s.guests.map((g) => (
          <span key={g.id} className="inline-flex h-9 items-center gap-1 rounded-full bg-stone-100 pr-1 pl-3 text-sm dark:bg-stone-800">
            {g.name}
            <button onClick={() => void s.updatePerson(g.id, { archived: true })} className="grid size-7 place-items-center rounded-full text-stone-400 hover:text-red-500" aria-label={`${g.name} vergeten`}>×</button>
          </span>
        ))}
      </div>
    </Section>
  );
}
