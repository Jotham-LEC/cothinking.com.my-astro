// How far down the page you are (components/Statusline.astro): the thin bar
// along the top at every width, and the status line's position in vim's
// words (Top, NN%, Bot, All) from lg up.
type Progress = { bar: HTMLElement | null; status: HTMLElement | null; frame: number | null };

export function initProgress() {
  const state: Progress = {
    bar: document.querySelector<HTMLElement>('[data-progress] > span'),
    status: document.querySelector<HTMLElement>('[data-status-scroll]'),
    frame: null,
  };
  if (!state.bar && !state.status) return;
  const schedule = () => {
    state.frame ??= requestAnimationFrame(() => update(state));
  };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update(state);
}

function update(state: Progress) {
  const doc = document.documentElement;
  const scrolled = doc.scrollTop || document.body.scrollTop;
  const max = (doc.scrollHeight || document.body.scrollHeight) - doc.clientHeight;
  const pct = max > 0 ? Math.min(100, Math.max(0, (scrolled / max) * 100)) : 0;
  if (state.bar) state.bar.style.width = `${pct}%`;
  if (state.status) state.status.textContent = position(max, pct);
  state.frame = null;
}

function position(max: number, pct: number): string {
  if (max <= 0) return 'All';
  if (pct <= 0) return 'Top';
  if (pct >= 100) return 'Bot';
  return `${Math.min(99, Math.max(1, Math.round(pct)))}%`;
}
