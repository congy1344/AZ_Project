/**
 * Blackjack Scorekeeper Logic
 */

// State
let state = {
    players: [], // { id, name, defaultBet, currentScore }
    round: 1,
    history: [], // { round: 1, transactions: [{ name, change }] }
    roundState: {} // { playerId: { type: 'win'|'lose'|'none', mult: 1 } }
};

// DOM Elements
const views = {
    setup: document.getElementById('setup-view'),
    game: document.getElementById('game-view')
};
const playerInputList = document.getElementById('player-input-list');
const playersGrid = document.getElementById('players-grid');
const roundDisplay = document.getElementById('round-number');
const historyList = document.getElementById('history-list');
const historyModal = document.getElementById('history-modal');

// Init
document.addEventListener('DOMContentLoaded', () => {
    loadState();
    if (state.players.length > 0 && state.round > 0) {
        showView('game');
        renderGame();
    } else {
        renderSetupInputs();
    }
    
    attachEventListeners();
});

function attachEventListeners() {
    // Setup View
    document.getElementById('btn-add-player').addEventListener('click', (e) => addPlayerInput(e));
    document.getElementById('btn-start-game').addEventListener('click', startGame);
    playerInputList.addEventListener('click', (e) => {
        if (e.target.classList.contains('remove-player')) {
            e.target.closest('.player-input-row').remove();
        }
    });

    // Game View
    document.getElementById('btn-next-round').addEventListener('click', commitRound);
    document.getElementById('btn-finish-game').addEventListener('click', showSummary);
    document.getElementById('btn-history').addEventListener('click', () => historyModal.classList.remove('hidden'));
    document.getElementById('btn-close-history').addEventListener('click', () => historyModal.classList.add('hidden'));

    // Summary Actions
    document.getElementById('btn-close-summary').addEventListener('click', () => document.getElementById('summary-modal').classList.add('hidden'));
    document.getElementById('btn-confirm-reset').addEventListener('click', resetGame);

    // Dynamic Game Events (Delegation)
    playersGrid.addEventListener('click', handleGameAction);

    // Global Dealer Controls
    document.querySelectorAll('.btn-global').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const action = e.target.dataset.action; // global-win-1, etc.
            if (!action) return;
            const mult = parseInt(action.split('-')[2]); // 1, 2, 3
            
            // "Cái Ăn Hết" => Dealer Win All
            state.players.forEach(p => {
                state.roundState[p.id] = { type: 'dealer_win', mult: mult };
            });
            renderGame();
        });
    });
}

// --- Logic: Setup ---

function renderSetupInputs() {
    playerInputList.innerHTML = '';
    // Use current players if they exist (re-editing setup?) or default
    // Basically just add a few rows
    // If state.players has data but we are in setup, maybe we want to edit them?
    // Let's assume blank slate if setup is shown initially, unless...
    // The previous logic was: if players>0 && round>0 -> game. Else setup.
    // If we are here, we probably want fresh inputs.
    // Let's add 4 inputs by default.
    for (let i = 0; i < 4; i++) {
        addPlayerInput();
    }
}

function addPlayerInput(e, playerData = null) {
    const div = document.createElement('div');
    div.className = 'player-input-row';
    const name = playerData ? playerData.name : '';
    const bet = playerData ? playerData.defaultBet : 10;
    
    div.innerHTML = `
        <input type="text" placeholder="Tên người chơi" class="input-name" value="${name}">
        <input type="number" placeholder="Cược (k)" class="input-bet" value="${bet}">
        <button class="btn-icon remove-player" aria-label="Xóa">×</button>
    `;
    playerInputList.appendChild(div);
}

function startGame() {
    const rows = document.querySelectorAll('.player-input-row');
    const newPlayers = [];
    rows.forEach((row, index) => {
        const nameInput = row.querySelector('.input-name');
        const betInput = row.querySelector('.input-bet');
        const name = nameInput.value.trim();
        const bet = parseInt(betInput.value) || 10;
        
        if (name) {
            newPlayers.push({
                id: 'p' + Date.now() + index,
                name: name,
                defaultBet: bet,
                currentScore: 0
            });
        }
    });

    if (newPlayers.length === 0) {
        alert('Vui lòng nhập tên ít nhất 1 người chơi!');
        return;
    }

    state.players = newPlayers;
    state.round = 1;
    state.history = [];
    state.roundState = {};
    
    saveState();
    renderGame();
    showView('game');
}

// --- Logic: Game Loop ---

function renderGame() {
    roundDisplay.textContent = state.round;
    playersGrid.innerHTML = '';

    state.players.forEach(p => {
        // Get pending state for this round
        const pState = state.roundState[p.id] || { type: 'none', mult: 1 };
        
        const card = document.createElement('div');
        card.className = `player-card`;
        card.dataset.id = p.id;

        // Visual score calc (preview)
        let displayScore = p.currentScore;
        let changeText = '';
        
        // LOGIC CHANGE: 
        // Metric is now "Dealer Profit from Player"
        // Dealer Win => +Amount to Score (Green)
        // Dealer Lose => -Amount from Score (Red)
        const amount = p.defaultBet * pState.mult;

        if (pState.type === 'dealer_win') {
            displayScore += amount; 
            changeText = `<span style="color:var(--primary); font-size:12px; font-weight:600;">(+${amount}k)</span>`;
        } else if (pState.type === 'dealer_lose') {
            displayScore -= amount; 
            changeText = `<span style="color:var(--danger); font-size:12px; font-weight:600;">(-${amount}k)</span>`;
        }

        // Color Logic: 
        // Positive = Dealer is winning (Green)
        // Negative = Dealer is losing (Red)
        const scoreClass = displayScore < 0 ? 'negative' : 'positive'; 

        // Multiplier Buttons HTML
        const mults = [1, 2, 3, 5];
        let multHtml = `<div class="multiplier-row">`;
        mults.forEach(m => {
            const active = (pState.mult === m) ? 'active' : '';
            multHtml += `<button class="btn-mult ${active}" data-val="${m}">x${m}</button>`;
        });
        multHtml += `</div>`;

        card.innerHTML = `
            <div class="card-header">
                <span class="p-name">${p.name}</span>
                <div class="p-score-wrapper">
                    <span class="p-score ${scoreClass}">${displayScore}k</span>
                    ${changeText}
                </div>
            </div>
            
            ${multHtml}

            <div class="card-actions">
                <button class="btn-action ${pState.type === 'dealer_win' ? 'active win' : ''}" data-type="dealer_win">Cái Thắng</button>
                <button class="btn-action ${pState.type === 'dealer_lose' ? 'active lose' : ''}" data-type="dealer_lose">Cái Thua</button>
            </div>
        `;
        playersGrid.appendChild(card);
    });
}

function handleGameAction(e) {
    const card = e.target.closest('.player-card');
    if (!card) return;

    const playerId = card.dataset.id;
    
    // Ensure entry exists
    if (!state.roundState[playerId]) {
        state.roundState[playerId] = { type: 'none', mult: 1 };
    }
    const pState = state.roundState[playerId];

    // Handle Multiplier Click
    if (e.target.classList.contains('btn-mult')) {
         const val = parseInt(e.target.dataset.val);
         pState.mult = val;
         renderGame();
    }
    
    // Handle Win/Lose Click
    if (e.target.classList.contains('btn-action')) {
        const type = e.target.dataset.type; // dealer_win or dealer_lose
        
        // Toggle logic: if clicking same active type, turn off. Else switch to it.
        if (pState.type === type) {
            
            pState.type = 'none';
        } else {
            pState.type = type;
        }
        renderGame();
    }
    
    // Save state after any interaction
    saveState();
}

function commitRound() {
    // Validation: Check if any player has no selected action (Win/Lose)
    const unselected = state.players.filter(p => {
        const pState = state.roundState[p.id];
        return !pState || pState.type === 'none';
    });

    if (unselected.length > 0) {
        const names = unselected.map(p => p.name).join(', ');
        // Prompt user: OK to skip, Cancel to return
        const allowSkip = confirm(
            `Các người chơi sau chưa có kết quả:\n${names}\n\n` + 
            `Nhấn OK để bỏ qua (không tính tiền).\n` + 
            `Nhấn Cancel để quay lại chọn.`
        );
        if (!allowSkip) return;
    }

    // Apply changes
    const transactionRecord = [];
    let someoneActed = false;
    
    state.players.forEach(p => {
        const pState = state.roundState[p.id];
        if (pState && pState.type !== 'none') {
            someoneActed = true;
            const amount = p.defaultBet * pState.mult;
            
            // Dealer Win => Dealer Score Increases (+)
            // Dealer Lose => Dealer Score Decreases (-)
            const change = (pState.type === 'dealer_win') ? amount : -amount;
            
            p.currentScore += change;
            
            const sign = change > 0 ? '+' : '';
            transactionRecord.push(`${p.name} (${sign}${change})`);
        }
    });

    if (!someoneActed) return;

    // Save history
    if (transactionRecord.length > 0) {
        state.history.push({
            round: state.round,
            details: transactionRecord.join(', ')
        });
    }

    // Advance Round
    state.round++;
    state.roundState = {}; 
    
    saveState();
    renderGame();
    renderHistory();
}

// --- Logic: Utils & Persistence ---

function showSummary() {
    const list = document.getElementById('summary-list');
    const totalEl = document.getElementById('summary-dealer-total');
    let dealerTotal = 0;
    
    list.innerHTML = state.players.map(p => {
        dealerTotal += p.currentScore;
        // p.currentScore is "Dealer Profit".
        // If > 0: Player owes Dealer (Player Loses)
        // If < 0: Dealer owes Player (Player Win)
        
        let status = '';
        let color = '';
        if (p.currentScore > 0) {
            status = `Thua ${p.currentScore}k`; // Player Loses
            color = 'var(--text-muted)';
        } else if (p.currentScore < 0) {
            status = `Thắng ${Math.abs(p.currentScore)}k`; // Player Wins
            color = 'var(--primary)';
        } else {
            status = 'Hòa';
            color = 'white';
        }

        return `
            <div class="history-item" style="display:flex; justify-content:space-between; font-size:16px;">
                <span>${p.name}</span>
                <strong style="color:${color}">${status}</strong>
            </div>
        `;
    }).join('');

    const dealerColor = dealerTotal >= 0 ? 'var(--primary)' : 'var(--danger)';
    const dealerText = dealerTotal >= 0 ? `Cái Lời: ${dealerTotal}k` : `Cái Lỗ: ${Math.abs(dealerTotal)}k`;

    totalEl.innerHTML = `
        <div style="margin-top:20px; padding-top:20px; border-top:1px solid rgba(255,255,255,0.1); font-size:20px; font-weight:700; text-align:center;">
            Tổng kết: <span style="color:${dealerColor}">${dealerText}</span>
        </div>
    `;

    document.getElementById('summary-modal').classList.remove('hidden');
}

function resetGame() {
    localStorage.removeItem('blackjack_state');
    location.reload();
}


function renderHistory() {
    historyList.innerHTML = state.history.map(h => `
        <div class="history-item">
            <strong>Ván ${h.round}:</strong> ${h.details}
        </div>
    `).join('');
}

function saveState() {
    localStorage.setItem('blackjack_state', JSON.stringify(state));
}

function loadState() {
    const saved = localStorage.getItem('blackjack_state');
    if (saved) {
        try {
            state = JSON.parse(saved);
        } catch (e) {
            console.error("Invalid state", e);
        }
    }
}

function showView(viewName) {
    document.querySelectorAll('.view').forEach(el => el.classList.add('hidden'));
    views[viewName].classList.remove('hidden');
    views[viewName].classList.add('active');
}
