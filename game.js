// ============================================================
// ИГРА «КВЕСТ» — невербальный логический квест для браузера
// ============================================================

// -------------------- СОСТОЯНИЕ ИГРЫ --------------------
const State = {
  currentLocation: 'room',
  inventory: [],
  selectedItem: null,
  flags: {
    keyCollected: false,
    doorOpened: false,
    mechanismPartsCollected: 0,
    mechanismFixed: false,
    leverFound: false,
    escaped: false
  },
  attempts: 0
};

// -------------------- ОПИСАНИЕ МИРА --------------------
const Locations = {
  room: {
    name: 'Комната',
    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
    objects: [
      { id: 'key', emoji: '🔑', x: 60, y: 70, w: 50, h: 50,
        action: () => collectItem('key', 'Ключ') },
      { id: 'door', emoji: '🚪', x: 820, y: 40, w: 90, h: 140,
        action: () => State.flags.doorOpened ? goTo('corridor') : tryOpenDoor() },
      { id: 'note', emoji: '📜', x: 300, y: 80, w: 45, h: 45,
        action: () => showThought('На стене висит странная схема: ⚙️ + 🔧 = 🔩') }
    ]
  },
  corridor: {
    name: 'Коридор',
    background: 'linear-gradient(135deg, #2c1810 0%, #1a1a2e 100%)',
    objects: [
      { id: 'part1', emoji: '⚙️', x: 200, y: 90, w: 50, h: 50,
        action: () => collectItem('part1', 'Шестерёнка') },
      { id: 'lever', emoji: '🎚️', x: 520, y: 70, w: 55, h: 70,
        action: () => tryPullLever() },
      { id: 'workshop_door', emoji: '🚪', x: 820, y: 40, w: 90, h: 140,
        action: () => goTo('workshop') },
      { id: 'back_door', emoji: '🚪', x: 30, y: 40, w: 80, h: 130,
        action: () => goTo('room') }
    ]
  },
  workshop: {
    name: 'Мастерская',
    background: 'linear-gradient(135deg, #0f3460 0%, #1a1a2e 100%)',
    objects: [
      { id: 'part2', emoji: '🔧', x: 400, y: 80, w: 50, h: 50,
        action: () => collectItem('part2', 'Гайка') },
      { id: 'mechanism', emoji: '🔩', x: 700, y: 100, w: 70, h: 70,
        action: () => tryFixMechanism() },
      { id: 'back_door2', emoji: '🚪', x: 30, y: 40, w: 80, h: 130,
        action: () => goTo('corridor') }
    ]
  }
};

// -------------------- ПРЕДМЕТЫ ИНВЕНТАРЯ --------------------
const Items = {
  key: { name: 'Ключ', emoji: '🔑' },
  part1: { name: 'Шестерёнка', emoji: '⚙️' },
  part2: { name: 'Гайка', emoji: '🔧' }
};

// -------------------- DOM-ЭЛЕМЕНТЫ --------------------
const scene = document.getElementById('scene');
const locationBg = document.getElementById('location-bg');
const objectsLayer = document.getElementById('objects-layer');
const character = document.getElementById('character');
const thoughtBubble = document.getElementById('thought-bubble');
const inventorySlots = document.getElementById('inventory-slots');
const btnHint = document.getElementById('btn-hint');
const btnReset = document.getElementById('btn-reset');
const cutscene = document.getElementById('cutscene');
const hintOverlay = document.getElementById('hint-overlay');

// -------------------- РЕНДЕРИНГ --------------------
function renderLocation() {
  const loc = Locations[State.currentLocation];
  locationBg.style.background = loc.background;
  objectsLayer.innerHTML = '';

  loc.objects.forEach(obj => {
    const el = document.createElement('div');
    el.className = 'game-object';
    el.dataset.id = obj.id;
    el.textContent = obj.emoji;
    el.style.left = obj.x + 'px';
    el.style.top = obj.y + 'px';
    el.style.width = obj.w + 'px';
    el.style.height = obj.h + 'px';
    el.style.fontSize = Math.min(obj.w, obj.h) * 0.7 + 'px';
    el.style.display = 'flex';
    el.style.justifyContent = 'center';
    el.style.alignItems = 'center';
    el.style.cursor = 'pointer';

    // Скрываем уже собранные или использованные предметы
    if (isCollected(obj.id)) el.classList.add('collected');

    el.addEventListener('click', () => {
      if (State.flags.escaped) return;
      State.attempts = 0;
      obj.action();
    });

    el.addEventListener('mouseenter', () => {
      character.classList.add('thinking');
      setTimeout(() => character.classList.remove('thinking'), 600);
    });

    objectsLayer.appendChild(el);
  });

  renderInventory();

  // Если игра уже пройдена при загрузке сохранения — показываем финальный экран
  if (State.flags.escaped) {
    showFinalScreen();
  }
}

function renderInventory() {
  inventorySlots.innerHTML = '';
  State.inventory.forEach(itemId => {
    const item = Items[itemId];
    const slot = document.createElement('div');
    slot.className = 'inventory-slot';
    if (State.selectedItem === itemId) slot.classList.add('selected');
    slot.textContent = item.emoji;
    slot.title = item.name + ' (ЛКМ — выбрать/снять выбор)';

    slot.addEventListener('click', () => {
      State.selectedItem = State.selectedItem === itemId ? null : itemId;
      showThought(State.selectedItem ? `${item.name} выбран` : 'Выбор предмета снят');
      renderLocation();
    });

    slot.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (State.selectedItem === itemId) {
        State.selectedItem = null;
        showThought('Выбор предмета снят');
        renderLocation();
      }
    });

    inventorySlots.appendChild(slot);
  });
}

function isCollected(id) {
  if (id === 'key') return State.flags.keyCollected;
  if (id === 'part1') return State.inventory.includes('part1') || State.flags.mechanismFixed;
  if (id === 'part2') return State.inventory.includes('part2') || State.flags.mechanismFixed;
  return State.inventory.includes(id);
}

// -------------------- ДЕЙСТВИЯ --------------------
function collectItem(id, name) {
  if (isCollected(id)) return;

  if (id === 'key') State.flags.keyCollected = true;
  if (id === 'part1' || id === 'part2') State.flags.mechanismPartsCollected++;

  State.inventory.push(id);
  character.classList.add('happy');
  setTimeout(() => character.classList.remove('happy'), 500);

  showThought(`Найдено: ${name}`);
  renderLocation();
  saveProgress();
}

function tryOpenDoor() {
  if (!State.inventory.includes('key')) {
    showThought('Дверь заперта. Нужен ключ.');
    return;
  }
  if (State.selectedItem !== 'key') {
    showThought('Ключ есть, но нужно выбрать его в инвентаре.');
    return;
  }
  State.flags.doorOpened = true;
  State.inventory = State.inventory.filter(i => i !== 'key');
  State.selectedItem = null;
  showCutscene('Дверь открыта! Вы попадаете в коридор...', () => {
    goTo('corridor');
  });
}

function tryPullLever() {
  if (!State.flags.mechanismFixed) {
    showThought('Рычаг не двигается. Кажется, не хватает детали...');
    return;
  }

  State.flags.leverFound = true;
  State.flags.escaped = true;
  saveProgress();
  showFinalScreen();
}

function tryFixMechanism() {
  if (State.flags.mechanismFixed) {
    showThought('Механизм уже исправно работает!');
    return;
  }

  const hasPart1 = State.inventory.includes('part1');
  const hasPart2 = State.inventory.includes('part2');

  if (!hasPart1 || !hasPart2) {
    showThought('Механизму не хватает деталей (нужны шестерёнка и гайка).');
    return;
  }
  if (State.selectedItem !== 'part1' && State.selectedItem !== 'part2') {
    showThought('Выберите одну из деталей в инвентаре.');
    return;
  }

  State.flags.mechanismFixed = true;
  State.inventory = State.inventory.filter(i => i !== 'part1' && i !== 'part2');
  State.selectedItem = null;

  showCutscene('Механизм был починен! Рычаг в коридоре теперь работает исправно.', () => {
    goTo('corridor');
  });
}

function goTo(locationId) {
  State.currentLocation = locationId;
  character.style.left = '120px';
  renderLocation();
  saveProgress();
}

// -------------------- НЕВЕРБАЛЬНЫЕ ПОДСКАЗКИ И КАТСЦЕНЫ --------------------
let thoughtTimeout = null;

function showThought(text) {
  thoughtBubble.textContent = text;
  thoughtBubble.classList.remove('hidden');

  // Вычисляем центр персонажа по горизонтали и его верхний край
  const charCenterX = character.offsetLeft + character.offsetWidth / 2;
  const charTopY = character.offsetTop;

  thoughtBubble.style.left = charCenterX + 'px';
  thoughtBubble.style.top = (charTopY - 15) + 'px'; // отступ 15px над головой
  thoughtBubble.style.transform = 'translate(-50%, -100%)';

  if (thoughtTimeout) clearTimeout(thoughtTimeout);
  thoughtTimeout = setTimeout(() => {
    thoughtBubble.classList.add('hidden');
  }, 3000);
}


function showCutscene(text, callback) {
  cutscene.textContent = text;
  cutscene.classList.remove('hidden');
  character.classList.add('happy');

  setTimeout(() => {
    cutscene.classList.add('hidden');
    character.classList.remove('happy');
    if (callback) callback();
  }, 2500);
}

function showFinalScreen() {
  cutscene.textContent = 'Игра пройдена';
  cutscene.classList.remove('hidden');
  character.classList.add('happy');
}

// -------------------- СИСТЕМА ПОДСКАЗОК --------------------
btnHint.addEventListener('click', () => {
  const hint = getHint();
  hintOverlay.textContent = hint;
  hintOverlay.classList.remove('hidden');
  setTimeout(() => hintOverlay.classList.add('hidden'), 4000);
});

function getHint() {
  if (State.flags.escaped)
    return '🎉 Вы уже прошли игру! Нажмите «Сброс», чтобы начать заново.';
  if (!State.flags.keyCollected && !State.flags.doorOpened)
    return '💡 Осмотритесь: в комнате есть что-то полезное';
  if (State.inventory.includes('key') && !State.flags.doorOpened)
    return '💡 Выберите ключ в инвентаре и нажмите на дверь';
  if (!State.flags.mechanismFixed)
    return '💡 Найдите шестерёнку в коридоре и гайку в мастерской (дверь справа), затем почините механизм';
  return '💡 Вернитесь в коридор и потяните рычаг';
}

// -------------------- СОХРАНЕНИЕ ПРОГРЕССА --------------------
function saveProgress() {
  try {
    localStorage.setItem('quest_save', JSON.stringify(State));
  } catch (e) {
    console.warn('Сохранение недоступно:', e);
  }
}

function loadProgress() {
  try {
    const saved = localStorage.getItem('quest_save');
    if (saved) {
      const parsed = JSON.parse(saved);
      Object.assign(State, parsed);
    }
  } catch (e) {
    console.warn('Загрузка недоступна:', e);
  }
}

btnReset.addEventListener('click', () => {
  localStorage.removeItem('quest_save');
  location.reload();
});
function showFinalScreen() {
  cutscene.innerHTML = `
    <div>Игра пройдена</div>
    <button id="btn-restart-final" style="margin-top: 20px; padding: 10px 20px; font-size: 16px; cursor: pointer;">
      Начать заново
    </button>
  `;
  cutscene.classList.remove('hidden');
  character.classList.add('happy');

  document.getElementById('btn-restart-final').addEventListener('click', () => {
    localStorage.removeItem('quest_save');
    location.reload();
  });
}

// -------------------- ЗАПУСК --------------------
loadProgress();
renderLocation();

// Примечание: рычаг в коридоре становится активным после починки механизма
// (для простоты прототипа проверка встроена в tryPullLever через флаг)
