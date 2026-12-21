/**
 * The calculator on /hanging-weight/half-beef-cost/. The share, every line of
 * the bill and the take-home estimate come from the app's own billFor(). The
 * cost per packaged pound is this page's own sum: total / take-home pounds.
 * Nothing is sent or stored.
 */
import { billFor } from './domain/bill.js';
import { lb, money, parseLb, parseMoney, parsePercent } from './domain/numbers.js';
import { SIZES } from './domain/shares.js';
import { SPECIES } from './domain/species.js';

/** Takes what was typed. Returns { error } or the figures in cents and hundredths of a pound. */
export function priceShare(f) {
  const weight = parseLb(f.weight ?? '');
  const price = parseMoney(f.price ?? '');
  const killFee = parseMoney(f.killFee ?? '');
  const cutWrap = parseMoney(f.cutWrap ?? '');
  const takeHomePct = parsePercent(f.takeHomePct ?? '');
  const units = Number(f.units);
  if (!SIZES.some((s) => s.units === units)) return { error: 'Pick a share.' };
  if ([weight, price, killFee, cutWrap].includes(undefined)) return { error: 'Use plain numbers, like 720 or 5.85.' };
  if (!takeHomePct) return { error: 'Take-home is a whole percent from 1 to 100, like 62.' };
  if (!weight) return { error: 'Add the weight of the whole animal.' };
  if (!price) return { error: 'Add the farm’s price per hanging pound.' };

  const live = f.weightIs === 'live';
  const bill = (processorPaidBy) =>
    billFor(
      {
        pricePerLb: price,
        killFee: killFee ?? 0,
        cutWrapPerLb: cutWrap ?? 0,
        otherFees: 0,
        processorPaidBy,
        liveLb: live ? weight : null,
        hangingLb: live ? null : weight,
        hangingPct: SPECIES.beef.hangingPct,
        takeHomePct,
      },
      { units, ownPricePerLb: null, flatPrice: null, extra: 0, extraNote: '' },
    );
  const all = bill(f.processing === 'included' ? 'included' : 'farm');
  const apart = f.processing === 'buyer' ? bill('buyer') : null;
  return {
    guess: all.basis === 'guess',
    shareLb: all.shareLb,
    lines: all.lines,
    total: all.total,
    toFarm: apart ? apart.total : all.total,
    toButcher: apart ? (apart.toProcessor ?? 0) : 0,
    takeHomeLb: all.takeHomeLb,
    perLb: all.takeHomeLb > 0 ? Math.round((all.total * 100) / all.takeHomeLb) : null,
  };
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('beef-calc');
  const out = document.getElementById('beef-out');
  const add = (parent, tag, text, cls) => {
    const el = parent.appendChild(document.createElement(tag));
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const draw = () => {
    const r = priceShare(Object.fromEntries(new FormData(form)));
    out.replaceChildren();
    const answer = add(out, 'p', '', 'calc-answer');
    if (r.error) {
      answer.textContent = r.error;
      return;
    }
    answer.append(r.guess ? 'Estimated total: ' : 'Total: ');
    add(answer, 'strong', money(r.total));
    if (r.perLb !== null) {
      answer.append(' for about ');
      add(answer, 'strong', lb(r.takeHomeLb));
      answer.append(' of packaged beef, or ');
      add(answer, 'strong', `${money(r.perLb)} a pound`);
      answer.append('.');
    }
    const body = add(add(out, 'table'), 'tbody');
    for (const l of r.lines) {
      const tr = add(body, 'tr');
      const td = add(tr, 'td', l.label);
      if (l.how) add(td, 'div', l.how, 'small');
      add(tr, 'td', money(l.cents));
    }
    if (r.toButcher) add(out, 'p', `You pay the farm ${money(r.toFarm)} and the butcher ${money(r.toButcher)}.`, 'calc-note');
    if (r.guess) add(out, 'p', `Hanging weight here is a guess: ${SPECIES.beef.hangingPct}% of the live weight. The bill changes once the carcass is weighed.`, 'calc-note');
  };
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', draw);
  draw();
}
