const CRITERIA = [
  { key: 'allyAdc', label: 'Synergia z sojuszniczym ADC' },
  { key: 'allyJungler', label: 'Synergia z sojuszniczym junglerem' },
  { key: 'enemySupport', label: 'Skuteczność przeciwko przeciwnemu supportowi' },
  { key: 'enemyAdc', label: 'Skuteczność przeciwko przeciwnemu ADC' }
];
const PAIRS = [];
for (let i = 0; i < CRITERIA.length; i += 1) {
  for (let j = i + 1; j < CRITERIA.length; j += 1) PAIRS.push([i, j]);
}
const SAATY_VALUES = [9, 8, 7, 6, 5, 4, 3, 2, 1, 1 / 2, 1 / 3, 1 / 4, 1 / 5, 1 / 6, 1 / 7, 1 / 8, 1 / 9];

let champions = [];
let answers = Array(PAIRS.length).fill(1);
let questionIndex = 0;
let isCalculating = false;

const $ = (selector) => document.querySelector(selector);
const roleOptions = (role) => champions.filter((champion) => champion.role === role);

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function setScreen(screen) {
  for (const [name, id] of [['context', 'contextScreen'], ['questions', 'questionScreen'], ['result', 'resultScreen']]) {
    document.getElementById(id).classList.toggle('hidden', name !== screen);
    document.querySelector(`[data-step-indicator="${name}"]`).classList.toggle('active', name === screen);
    document.querySelector(`[data-step-indicator="${name}"]`).classList.toggle('complete', name !== screen && (screen === 'result' || (screen === 'questions' && name === 'context')));
  }
  window.scrollTo(0, 0);
}

function renderSelects() {
  const bindings = [['allyAdc', 'ADC'], ['enemyAdc', 'ADC'], ['allyJungler', 'Jungle'], ['enemySupport', 'Support']];
  for (const [id, role] of bindings) {
    const select = document.getElementById(id);
    select.innerHTML += roleOptions(role).map((champion) => `<option value="${escapeHtml(champion._id)}">${escapeHtml(champion.name)}</option>`).join('');
  }
}

function selectedCharacters() {
  return {
    allyAdcId: $('#allyAdc').value,
    allyJunglerId: $('#allyJungler').value,
    enemyAdcId: $('#enemyAdc').value,
    enemySupportId: $('#enemySupport').value
  };
}

function showMessage(selector, message) {
  const element = $(selector);
  element.textContent = message;
  element.classList.remove('hidden');
}

function hideMessage(selector) {
  $(selector).classList.add('hidden');
}

function currentPair() {
  const [leftIndex, rightIndex] = PAIRS[questionIndex];
  return { left: CRITERIA[leftIndex], right: CRITERIA[rightIndex] };
}

function responseDescription(value) {
  const { left, right } = currentPair();
  if (value === 1) return `Równa ważność: ${left.label} i ${right.label} · Saaty 1`;
  const strength = value > 1 ? value : 1 / value;
  const favored = value > 1 ? left.label : right.label;
  const other = value > 1 ? right.label : left.label;
  return `Mocniej preferowane: ${favored} · w porównaniu z: ${other} · Saaty ${formatSaaty(strength)}`;
}

function renderQuestion() {
  const { left, right } = currentPair();
  $('#leftCriterion').textContent = left.label;
  $('#rightCriterion').textContent = right.label;
  $('#questionCounter').textContent = `PYTANIE ${questionIndex + 1} / ${PAIRS.length}`;
  $('#questionPercent').textContent = `${Math.round(((questionIndex + 1) / PAIRS.length) * 100)}%`;
  $('#progressFill').style.width = `${((questionIndex + 1) / PAIRS.length) * 100}%`;
  const slider = $('#saatySlider');
  slider.value = SAATY_VALUES.indexOf(answers[questionIndex]);
  $('#preferenceReadout').textContent = responseDescription(answers[questionIndex]);
  $('#previousQuestion').disabled = questionIndex === 0;
  $('#nextQuestion').disabled = false;
  $('#nextQuestion').innerHTML = questionIndex === PAIRS.length - 1 ? 'Pokaż wynik <span>→</span>' : 'Następne pytanie <span>→</span>';
}

function startQuestions() {
  const selection = selectedCharacters();
  if (Object.values(selection).some((value) => !value)) {
    showMessage('#contextError', 'Wybierz po jednej postaci w każdym polu.');
    return;
  }
  hideMessage('#contextError');
  answers = Array(PAIRS.length).fill(1);
  questionIndex = 0;
  renderQuestion();
  setScreen('questions');
}

function formatSaaty(value) {
  return value < 1 ? `1/${Math.round(1 / value)}` : String(value);
}

function renderMatrixTable(title, matrix, labels, cr = null) {
  const heading = cr === null ? title : `${title} · CR ${cr.toFixed(3)}`;
  const header = `<tr><th></th>${labels.map((label) => `<th>${escapeHtml(label)}</th>`).join('')}</tr>`;
  const rows = matrix.map((row, i) => `<tr><th>${escapeHtml(labels[i])}</th>${row.map((value) => `<td>${formatSaaty(value)}</td>`).join('')}</tr>`).join('');
  return `<div class="matrix-table-block"><h3>${escapeHtml(heading)}</h3><div class="table-scroll"><table class="ahp-matrix"><thead>${header}</thead><tbody>${rows}</tbody></table></div></div>`;
}

function renderResult(result) {
  const names = [result.selection.allyAdc, result.selection.allyJungler, result.selection.enemyAdc, result.selection.enemySupport];
  $('#resultContext').textContent = `${names[0]} + ${names[1]} · przeciwko ${names[2]} + ${names[3]}`;
  const maxScore = Math.max(...result.ranking.map((item) => item.globalScore));
  $('#topRecommendations').innerHTML = result.ranking.slice(0, 3).map((item, index) => {
    const share = item.globalScore * 100;
    return `<article class="recommendation-card ${index === 0 ? 'winner' : ''}"><div class="recommendation-rank">${index === 0 ? 'NAJLEPSZE DOPASOWANIE' : `REKOMENDACJA 0${index + 1}`}</div><div class="recommendation-name">${escapeHtml(item.name)}</div><div class="recommendation-score">${share.toFixed(1)}<span>%</span></div><div class="result-meter"><span style="width:${maxScore ? (item.globalScore / maxScore) * 100 : 0}%"></span></div></article>`;
  }).join('');

  const remaining = result.ranking.slice(3).map((item, index) => `<div class="remaining-row"><span>${index + 4}. ${escapeHtml(item.name)}</span><b>${(item.globalScore * 100).toFixed(1)}%</b></div>`).join('');
  const weights = result.criteria.map((criterion, index) => `<div class="weight-row"><span>${escapeHtml(criterion.label)}</span><b>${(result.criteriaWeights[index] * 100).toFixed(1)}%</b></div>`).join('');
  const cr = result.criteriaConsistency.cr;
  $('#criterionWeights').innerHTML = weights;
  $('#remainingRanking').innerHTML = remaining;
  $('#remainingSection').classList.toggle('hidden', !remaining);
  $('#consistencyResult').textContent = `CR = ${cr.toFixed(3)} · ${cr < 0.1 ? 'spójność akceptowalna' : 'porównania są niespójne'}`;
  $('#consistencyResult').className = `consistency-result ${cr >= 0.1 ? 'inconsistent' : ''}`;
  $('#consistencyHelp').textContent = cr < 0.1
    ? 'CR poniżej 0,10 oznacza akceptowalną spójność porównań.'
    : 'W projekcie CR musi być mniejsze niż 0,10. Wysoki wynik oznacza, że część odpowiedzi sobie przeczy. Popraw porównania przed interpretacją rankingu.';
  $('#reviseComparisons').classList.toggle('hidden', cr >= 0.1);
  $('#matrixConsistencyList').innerHTML = result.criteria.map((criterion) => `<div class="matrix-check"><span>${escapeHtml(criterion.label)}</span><b class="${criterion.cr >= 0.1 ? 'inconsistent' : ''}">CR ${criterion.cr.toFixed(3)} · ${criterion.cr < 0.1 ? 'OK' : 'sprawdź'}</b></div>`).join('');
  const criteriaMatrixLabels = ['C1', 'C2', 'C3', 'C4'];
  const criterionMatrices = result.criteria.map((criterion) => {
    const labels = criterion.alternativeWeights.map((alternative) => alternative.name);
    const scores = criterion.alternativeWeights.map((alternative, index) => (
      `${escapeHtml(alternative.name)}: ${criterion.scores[index].toFixed(2)}`
    )).join(' · ');
    return `${renderMatrixTable(`Warianty · ${criterion.label}`, criterion.matrix, labels, criterion.cr)}<p class="matrix-scores">Oceny modelu przed utworzeniem macierzy: ${scores}</p>`;
  }).join('');
  const criteriaLegend = `<p class="matrix-legend">C1: ${escapeHtml(CRITERIA[0].label)} · C2: ${escapeHtml(CRITERIA[1].label)} · C3: ${escapeHtml(CRITERIA[2].label)} · C4: ${escapeHtml(CRITERIA[3].label)}</p>`;
  $('#matrixTables').innerHTML = renderMatrixTable('Kryteria względem celu', result.criteriaMatrix, criteriaMatrixLabels, result.criteriaConsistency.cr) + criteriaLegend + criterionMatrices;
  const baselineRanking = result.ranking.map((candidate) => (
    `${candidate.name} (${(candidate.globalScore * 100).toFixed(1)}%)`
  )).join(' → ');
  const sensitivityRows = CRITERIA.map((criterion, changedIndex) => {
    const rankings = [0.8, 1.2].map((factor) => {
      const weights = result.criteriaWeights.map((weight, i) => weight * (i === changedIndex ? factor : 1));
      const total = weights.reduce((sum, weight) => sum + weight, 0);
      const normalized = weights.map((weight) => weight / total);
      return result.ranking.map((candidate) => ({
        name: candidate.name,
        score: result.criteria.reduce((sum, criterionResult, i) => {
          const local = criterionResult.alternativeWeights.find((variant) => variant.id === candidate.id)?.weight || 0;
          return sum + local * normalized[i];
        }, 0)
      })).sort((a, b) => b.score - a.score).map((candidate) => (
        `${candidate.name} (${(candidate.score * 100).toFixed(1)}%)`
      )).join(' → ');
    });
    return `<tr><td>${escapeHtml(criterion.label)}</td><td>${escapeHtml(rankings[0])}</td><td>${escapeHtml(rankings[1])}</td></tr>`;
  });
  $('#sensitivitySummary').innerHTML = `<p class="sensitivity-baseline">Ranking bazowy: <b>${escapeHtml(baselineRanking)}</b></p><div class="table-scroll"><table class="sensitivity-table"><thead><tr><th>Zmieniana waga</th><th>Pełny ranking po −20%</th><th>Pełny ranking po +20%</th></tr></thead><tbody>${sensitivityRows.join('')}</tbody></table></div>`;
  hideMessage('#resultError');
  setScreen('result');
}

async function calculate() {
  isCalculating = true;
  $('#nextQuestion').disabled = true;
  $('#nextQuestion').textContent = 'Obliczam…';
  hideMessage('#questionError');
  const criteriaComparisons = PAIRS.map(([i, j], index) => ({ i, j, value: answers[index] }));
  try {
    const response = await fetch('/api/recommendations', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...selectedCharacters(), criteriaComparisons })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Nie udało się obliczyć rankingu.');
    renderResult(result);
  } catch (error) {
    showMessage('#questionError', error.message);
    $('#nextQuestion').disabled = false;
    $('#nextQuestion').textContent = 'Spróbuj ponownie';
  } finally {
    isCalculating = false;
    $('#nextQuestion').disabled = false;
  }
}

async function loadChampions() {
  const response = await fetch('/api/champions');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Nie udało się pobrać postaci z MongoDB.');
  champions = data;
  renderSelects();
}

$('#startButton').addEventListener('click', startQuestions);
$('#backToContext').addEventListener('click', () => setScreen('context'));
$('#previousQuestion').addEventListener('click', () => {
  if (questionIndex > 0) questionIndex -= 1;
  renderQuestion();
});
$('#nextQuestion').addEventListener('click', () => {
  if (isCalculating) return;
  const sliderIndex = Number($('#saatySlider').value);
  answers[questionIndex] = SAATY_VALUES[sliderIndex];
  if (questionIndex < PAIRS.length - 1) {
    questionIndex += 1;
    renderQuestion();
  } else {
    calculate();
  }
});
$('#saatySlider').addEventListener('input', (event) => {
  answers[questionIndex] = SAATY_VALUES[Number(event.target.value)];
  $('#preferenceReadout').textContent = responseDescription(answers[questionIndex]);
});
$('#newAnalysis').addEventListener('click', () => setScreen('context'));
$('#reviseComparisons').addEventListener('click', () => {
  questionIndex = 0;
  renderQuestion();
  setScreen('questions');
});

renderQuestion();
loadChampions().catch((error) => showMessage('#contextError', error.message));
