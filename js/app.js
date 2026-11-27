async function initApp() {
  const meRes = await fetch('/api/me');
  if (!meRes.ok) return;
  const me = await meRes.json();

  const userBadge = document.getElementById('userBadge');
  if (userBadge) userBadge.textContent = me.username;

  // Afficher le lien Équipe uniquement pour le Master Admin
  const teamLink = document.getElementById('navTeam');
  if (teamLink && me.role === 'master') {
    teamLink.style.display = 'inline-block';
  }
}

async function logout() {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/login.html';
}

// Page Chasse (index.html)
async function launchHunt(e) {
  e.preventDefault();
  const btn = document.getElementById('huntBtn');
  const log = document.getElementById('huntLog');
  const niche = document.getElementById('niche').value;
  const city = document.getElementById('city').value;
  const limit = document.getElementById('limit').value;

  btn.disabled = true;
  btn.textContent = 'NyXia explore et audite...';
  log.innerHTML = '<p style="color:var(--lilac-ice)">Extraction Google Places + audit Browser Rendering en cours (environ 15 à 40 secondes)...</p>';

  const res = await fetch('/api/hunt', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ niche, city, limit })
  });
  const data = await res.json();

  btn.disabled = false;
  btn.textContent = 'Lancer la chasse NyXia';

  if (data.ok) {
    log.innerHTML = `<p style="color:var(--gold-champagne)">Terminé : ${data.found} fiches analysées, <strong>${data.added} prospects qualifiés</strong> ajoutés avec courriel prêt à valider.</p>
    <a href="/prospects.html" class="btn btn-sapphire" style="margin-top:0.8rem">Voir les prospects & valider les courriels</a>`;
  } else {
    log.innerHTML = `<p style="color:#ff8a8a">Erreur : ${data.error || 'Échec de la recherche'}</p>`;
  }
}

// Page Prospects (prospects.html) & Conversions (conversions.html)
async function loadProspects(status = 'to_review') {
  const container = document.getElementById('prospectsList');
  if (!container) return;

  const res = await fetch(`/api/prospects?status=${status}`);
  const { prospects } = await res.json();

  if (!prospects.length) {
    container.innerHTML = '<p style="color:var(--silver-soft)">Aucun dossier dans cette section pour le moment.</p>';
    return;
  }

  container.innerHTML = prospects.map(p => {
    const reasons = JSON.parse(p.neglect_reasons || '[]');
    const imgHtml = p.screenshot_key
      ? `<img src="/r2/${p.screenshot_key}" class="prospect-shot" alt="Aperçu site">`
      : `<div class="prospect-shot" style="display:flex;align-items:center;justify-content:center;color:var(--silver-soft);font-size:0.8rem">Pas de site web / capture</div>`;

    return `
      <div class="prospect-item" id="card-${p.id}">
        <div>
          ${imgHtml}
          <div style="margin-top:0.7rem;font-size:0.85rem;color:var(--silver-soft)">
            <div><strong>Tél :</strong> ${p.phone || 'Non indiqué'}</div>
            <div><strong>Note Google :</strong> ${p.rating || '-'} ★ (${p.review_count || 0} avis)</div>
            ${p.website ? `<div><a href="${p.website}" target="_blank" style="color:var(--gold-champagne)">Visiter le site ↗</a></div>` : ''}
          </div>
        </div>
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:1rem">
            <h3 style="color:var(--ivory);font-size:1.15rem">${p.business_name}</h3>
            <span class="badge badge-warn">Score lacunes : ${p.neglect_score}/100</span>
          </div>
          <p style="font-size:0.84rem;color:var(--silver-soft)">${p.address}</p>
          <ul class="reasons-list">${reasons.map(r => `<li>${r}</li>`).join('')}</ul>

          ${status === 'to_review' ? `
            <div style="margin-top:0.9rem;display:grid;gap:0.6rem">
              <input type="email" id="email-${p.id}" value="${p.email || ''}" placeholder="Adresse courriel du prospect">
              <input type="text" id="subj-${p.id}" value="${(p.email_subject || '').replace(/"/g, '&quot;')}">
              <textarea rows="5" id="body-${p.id}">${p.email_body || ''}</textarea>
              <div style="display:flex;gap:0.6rem;flex-wrap:wrap">
                <button class="btn btn-gold" onclick="sendProspectEmail(${p.id})">Valider & Envoyer via Resend</button>
                <button class="btn btn-sapphire" onclick="changeStatus(${p.id}, 'converted')">Marquer Converti</button>
                <button class="btn btn-ghost" onclick="changeStatus(${p.id}, 'ignored')">Ignorer</button>
              </div>
            </div>
          ` : `
            <div style="margin-top:0.9rem;display:flex;gap:0.6rem">
              <span class="badge badge-lilac">Courriel : ${p.email || 'N/A'}</span>
              ${status === 'sent' ? `<button class="btn btn-gold" onclick="changeStatus(${p.id}, 'converted')">Passer en Client Converti</button>` : ''}
            </div>
          `}
        </div>
      </div>
    `;
  }).join('');
}

async function sendProspectEmail(id) {
  const to = document.getElementById(`email-${id}`).value;
  const subject = document.getElementById(`subj-${id}`).value;
  const body = document.getElementById(`body-${id}`).value;

  const res = await fetch('/api/prospects/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, to, subject, body })
  });
  const data = await res.json();
  if (data.ok) {
    document.getElementById(`card-${id}`).remove();
  } else {
    alert(data.error);
  }
}

async function changeStatus(id, status) {
  await fetch('/api/prospects/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, status })
  });
  document.getElementById(`card-${id}`).remove();
}

// Page Équipe (equipe.html)
async function loadTeam() {
  const list = document.getElementById('teamList');
  if (!list) return;
  const res = await fetch('/api/team');
  const { users } = await res.json();
  list.innerHTML = users.map(u => `
    <div style="display:flex;justify-content:space-between;align-items:center;padding:0.75rem 0;border-bottom:1px solid rgba(200,210,224,0.14)">
      <div>
        <strong style="color:var(--ivory)">${u.username}</strong>
        <span class="badge badge-lilac" style="margin-left:0.5rem">Accès Prospection</span>
      </div>
      <button class="btn btn-ghost" onclick="deleteTeamUser(${u.id})">Révoquer</button>
    </div>
  `).join('') || '<p style="color:var(--silver-soft)">Aucun accès équipe créé.</p>';
}

async function createTeamUser(e) {
  e.preventDefault();
  const username = document.getElementById('newUsername').value;
  const password = document.getElementById('newPassword').value;
  const res = await fetch('/api/team', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (data.ok) {
    e.target.reset();
    loadTeam();
  } else {
    alert(data.error);
  }
}

async function deleteTeamUser(id) {
  await fetch(`/api/team?id=${id}`, { method: 'DELETE' });
  loadTeam();
}

document.addEventListener('DOMContentLoaded', initApp);
