import { clearance } from './joints.js';
import { tailAngles } from './tail.js';

const $ = id => document.getElementById(id);
const degrees = a => (a * 180 / Math.PI).toFixed(1) + '°';

export function jointPanel(fish, redraw) {
  const stage = document.querySelector('.stage'), panel = $('joints'), pick = $('joint-pick');
  const detail = $('detail'), expand = $('expand');
  const bars = fish.joints.map(({ region, first }, i) => {
    const label = first ? 'V' + (first - 1) + '–' + first : '鳍条';
    pick.add(new Option((i + 1) + ' ' + region + ' · ' + label, String(i)));
    const cell = document.createElement('span');
    cell.append(document.createElement('i'));
    $('joint-bars').prepend(cell);
    return cell;
  });
  let current = 11, close = false, large = false;
  function layout() {
    stage.classList.toggle('inspecting', large);
    detail.setAttribute('aria-pressed', close);
    detail.textContent = close ? '看全身' : '看局部';
    expand.setAttribute('aria-pressed', large);
    expand.textContent = large ? '恢复对比' : '放大';
    redraw();
  }
  pick.onchange = () => {
    if (pick.value === '') close = false;
    else current = Number(pick.value);
    layout();
  };
  detail.onclick = () => {
    close = !close;
    if (close) pick.value = String(current);
    layout();
  };
  expand.onclick = () => { large = !large; layout(); };

  return {
    get joint() { return current; },
    get focus() { return close ? current : null; },
    select(joint) {
      current = joint;
      pick.value = String(joint);
      redraw();
    },
    show(visible) {
      panel.hidden = !visible;
      document.querySelector('.two').hidden = visible;
      if (!visible) close = large = false;
      layout();
    },
    update() {
      const { joints, th } = fish;
      let peak = -1;
      for (let j = 0; j < joints.length; j++) {
        const angle = Math.abs(th[j + 1] - th[j]), frac = angle / joints[j].max;
        const fill = bars[j].firstChild;
        fill.style.transform = 'scaleY(' + Math.min(1, frac) + ')';
        fill.classList.toggle('loaded', angle > joints[j].onset);
        if (pick.value === '' && frac > peak) { peak = frac; current = j; }
      }
      bars.forEach((bar, j) => bar.classList.toggle('active', j === current));
      const joint = joints[current], q = Math.abs(th[current + 1] - th[current]);
      $('region').textContent = (current + 1) + ' · ' + joint.region;
      $('angle').textContent = degrees(q);
      $('bound').textContent = degrees(joint.max);
      $('gap').textContent = (1000 * clearance(joint, q, -1)).toFixed(2) + ' mm';
      const { peduncle, fin } = tailAngles(fish);
      $('peduncle-angle').textContent = degrees(Math.abs(peduncle));
      $('fin-angle').textContent = degrees(Math.abs(fin));
    },
  };
}
