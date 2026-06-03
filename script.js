// DOM elements
const mean1Input = document.getElementById('mean1');
const mean2Input = document.getElementById('mean2');
const diffSlider = document.getElementById('diffSlider');
const deltaSpan = document.getElementById('deltaValue');
const sdInput = document.getElementById('sd');
const n1Input = document.getElementById('n1');
const n2Input = document.getElementById('n2');
const alphaInput = document.getElementById('alpha');
const alphaShowSpan = document.getElementById('alphaShow');
const tStatSpan = document.getElementById('tStat');
const dfSpan = document.getElementById('dfVal');
const pValSpan = document.getElementById('pValDisplay');
const cohenDSpan = document.getElementById('cohenD');
const significanceBadge = document.getElementById('significanceBadge');
const resetBtn = document.getElementById('resetDefaults');

// Plot references
const distPlotDiv = document.getElementById('distPlot');
const tDistPlotDiv = document.getElementById('tDistPlot');

// Helper functions for bidirectional binding
function syncMean2FromDelta() {
    let m1 = parseFloat(mean1Input.value);
    let delta = parseFloat(diffSlider.value);
    if (!isNaN(m1) && !isNaN(delta)) {
        mean2Input.value = (m1 + delta).toFixed(4);
    }
}
function syncDeltaFromMean2() {
    let m1 = parseFloat(mean1Input.value);
    let m2 = parseFloat(mean2Input.value);
    if (!isNaN(m1) && !isNaN(m2)) {
        let delta = m2 - m1;
        diffSlider.value = delta;
        deltaSpan.innerText = delta.toFixed(3);
    } else {
        deltaSpan.innerText = "?";
    }
}
function updateDeltaDisplay() {
    let delta = parseFloat(diffSlider.value);
    deltaSpan.innerText = delta.toFixed(3);
}

// Main update function: compute statistics, update charts
function fullUpdate() {
    let mean1 = parseFloat(mean1Input.value);
    let mean2 = parseFloat(mean2Input.value);
    let sd = parseFloat(sdInput.value);
    let n1 = parseInt(n1Input.value, 10);
    let n2 = parseInt(n2Input.value, 10);
    let alpha = parseFloat(alphaInput.value);

    if (isNaN(mean1) || isNaN(mean2) || isNaN(sd) || isNaN(n1) || isNaN(n2) || isNaN(alpha) || sd <= 0 || n1 < 2 || n2 < 2) {
        return;
    }

    // Compute test statistics
    let se = sd * Math.sqrt(1/n1 + 1/n2);
    let t = (mean1 - mean2) / se;
    let df = n1 + n2 - 2;
    let p = 2 * (1 - jStat.studentt.cdf(Math.abs(t), df));
    let cohen_d = Math.abs(mean1 - mean2) / sd;

    // Update result panel
    tStatSpan.innerText = t.toFixed(5);
    dfSpan.innerText = df;
    pValSpan.innerText = p.toFixed(6);
    cohenDSpan.innerText = cohen_d.toFixed(4);
    let isSignificant = (p < alpha);
    significanceBadge.innerText = isSignificant ? "Reject H₀ · Significant" : "Fail to reject H₀ · Not significant";
    significanceBadge.style.backgroundColor = isSignificant ? "#d4edc9" : "#ffe1cc";
    significanceBadge.style.color = isSignificant ? "#2c5e2a" : "#b45309";

    // 1) Two normal distribution curves
    const minX = Math.min(mean1, mean2) - 3.5 * sd;
    const maxX = Math.max(mean1, mean2) + 3.5 * sd;
    const xVals = [];
    const step = (maxX - minX) / 300;
    for (let x = minX; x <= maxX; x += step) xVals.push(x);

    function pdfNormal(x, mu, sigma) {
        return (1 / (sigma * Math.sqrt(2 * Math.PI))) * Math.exp(-0.5 * Math.pow((x - mu)/sigma, 2));
    }
    const pdf1 = xVals.map(x => pdfNormal(x, mean1, sd));
    const pdf2 = xVals.map(x => pdfNormal(x, mean2, sd));

    const distTrace1 = {
        x: xVals, y: pdf1, type: 'scatter', mode: 'lines', name: `Group 1 (μ = ${mean1.toFixed(2)})`,
        line: { color: '#2c7da0', width: 3 }, fill: 'tozeroy', fillcolor: 'rgba(44,125,160,0.12)'
    };
    const distTrace2 = {
        x: xVals, y: pdf2, type: 'scatter', mode: 'lines', name: `Group 2 (μ = ${mean2.toFixed(2)})`,
        line: { color: '#e07a5f', width: 3 }, fill: 'tozeroy', fillcolor: 'rgba(224,122,95,0.12)'
    };
    const distLayout = {
        title: { text: `Effect separation: d = ${cohen_d.toFixed(3)}`, font: { size: 13 } },
        xaxis: { title: "Observation value", zeroline: true, zerolinecolor: '#aaa' },
        yaxis: { title: "Probability density", zeroline: false },
        legend: { orientation: 'h', yanchor: 'bottom', y: 1.02, xanchor: 'center', x: 0.5 },
        margin: { t: 50, l: 45, r: 20, b: 35 },
        hovermode: 'closest',
        plot_bgcolor: '#fdfeff',
        paper_bgcolor: '#ffffff'
    };
    Plotly.react(distPlotDiv, [distTrace1, distTrace2], distLayout, { responsive: true });

    // 2) t-distribution plot with p-value shading
    let tMaxRange = Math.max(4.5, Math.abs(t) + 1.2);
    let tMinRange = -tMaxRange;
    const tVals = [];
    const tStep = (tMaxRange - tMinRange) / 500;
    for (let tv = tMinRange; tv <= tMaxRange; tv += tStep) tVals.push(tv);
    function tPDF(x, dfVal) {
        return jStat.studentt.pdf(x, dfVal);
    }
    const tCurveY = tVals.map(x => tPDF(x, df));

    const mainTrace = {
        x: tVals, y: tCurveY, type: 'scatter', mode: 'lines', name: `t-distribution (df = ${df})`,
        line: { color: '#2c3e50', width: 2.5 }, fill: 'none'
    };

    // Shading for p-value region (both tails)
    let leftTailX = [], leftTailY = [];
    let rightTailX = [], rightTailY = [];
    let absT = Math.abs(t);
    for (let i = 0; i < tVals.length; i++) {
        let xv = tVals[i];
        let yv = tCurveY[i];
        if (xv <= -absT) {
            leftTailX.push(xv);
            leftTailY.push(yv);
        }
        if (xv >= absT) {
            rightTailX.push(xv);
            rightTailY.push(yv);
        }
    }
    if(leftTailX.length) {
        leftTailX.unshift(tMinRange);
        leftTailY.unshift(0);
        leftTailX.push(-absT);
        leftTailY.push(tPDF(-absT, df));
    }
    if(rightTailX.length) {
        rightTailX.unshift(absT);
        rightTailY.push(tPDF(absT, df));
        rightTailX.push(tMaxRange);
        rightTailY.push(0);
    }

    let shadeTraces = [];
    if (leftTailX.length > 2) {
        shadeTraces.push({
            x: leftTailX, y: leftTailY, type: 'scatter', mode: 'lines', fill: 'tozeroy',
            fillcolor: 'rgba(201, 79, 79, 0.65)', line: { width: 0 }, name: 'p-value region', showlegend: false
        });
    }
    if (rightTailX.length > 2) {
        shadeTraces.push({
            x: rightTailX, y: rightTailY, type: 'scatter', mode: 'lines', fill: 'tozeroy',
            fillcolor: 'rgba(201, 79, 79, 0.65)', line: { width: 0 }, name: 'p-value region', showlegend: false
        });
    }

    // Critical values
    let tCrit = jStat.studentt.inv(1 - alpha/2, df);
    let shapesArray = [];
    const vline = (xval, color, dash) => ({
        type: 'line', x0: xval, x1: xval, y0: 0, y1: Math.max(...tCurveY)*0.92,
        line: { color: color, width: 2, dash: dash }
    });
    if (tCrit < tMaxRange && tCrit > tMinRange) shapesArray.push(vline(tCrit, '#2c7da0', 'dash'));
    if (-tCrit > tMinRange && -tCrit < tMaxRange) shapesArray.push(vline(-tCrit, '#2c7da0', 'dash'));
    if (Math.abs(t) < tMaxRange && Math.abs(t) > tMinRange) {
        shapesArray.push({
            type: 'line', x0: t, x1: t, y0: 0, y1: tPDF(t, df)*1.05,
            line: { color: '#e07a5f', width: 2.8, dash: 'solid' }
        });
    }

    const tLayout = {
        title: { text: `p-value = ${p.toFixed(6)} ${p < alpha ? '◆ Significant at α = ' + alpha : '▷ Not significant at α = ' + alpha}`, font: { size: 13 } },
        xaxis: { title: "t value", zeroline: true, zerolinewidth: 1.5, zerolinecolor: '#888' },
        yaxis: { title: "Probability density", zeroline: false },
        shapes: shapesArray,
        legend: { orientation: 'h', yanchor: 'bottom', y: 1.02, xanchor: 'center', x: 0.5 },
        margin: { t: 55, l: 45, r: 20, b: 35 },
        plot_bgcolor: '#fbfefc',
        paper_bgcolor: '#ffffff'
    };
    Plotly.react(tDistPlotDiv, [mainTrace, ...shadeTraces], tLayout, { responsive: true });
}

// Reset to meaningful example (moderate effect, borderline significant)
function resetToDefault() {
    mean1Input.value = "100";
    mean2Input.value = "108.5";
    sdInput.value = "14";
    n1Input.value = "32";
    n2Input.value = "32";
    alphaInput.value = "0.05";
    let m1 = parseFloat(mean1Input.value);
    let m2 = parseFloat(mean2Input.value);
    let delta = m2 - m1;
    diffSlider.value = delta;
    updateDeltaDisplay();
    syncMean2FromDelta();
    alphaShowSpan.innerText = alphaInput.value;
    fullUpdate();
}

// Event listeners
mean1Input.addEventListener('input', () => { syncDeltaFromMean2(); fullUpdate(); });
mean2Input.addEventListener('input', () => { syncDeltaFromMean2(); fullUpdate(); });
diffSlider.addEventListener('input', () => { updateDeltaDisplay(); syncMean2FromDelta(); fullUpdate(); });
sdInput.addEventListener('input', fullUpdate);
n1Input.addEventListener('input', fullUpdate);
n2Input.addEventListener('input', fullUpdate);
alphaInput.addEventListener('input', () => { alphaShowSpan.innerText = parseFloat(alphaInput.value).toFixed(4); fullUpdate(); });
resetBtn.addEventListener('click', resetToDefault);

// Initialize
window.addEventListener('load', () => {
    resetToDefault();
});