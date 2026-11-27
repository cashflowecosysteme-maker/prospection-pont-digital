export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    // 1. Routes API publiques (Login & Images R2)
    if (path === '/api/login' && request.method === 'POST') {
      return handleLogin(request, env);
    }
    if (path.startsWith('/r2/')) {
      return serveR2File(path.replace('/r2/', ''), env);
    }

    // 2. Fichiers statiques publics (CSS, JS, page login)
    const publicPaths = ['/login.html', '/css/style.css', '/js/stars.js', '/js/app.js'];
    if (publicPaths.includes(path)) {
      return env.ASSETS.fetch(request);
    }

    // 3. Vérification de session pour toutes les pages et API protégées
    const session = await verifySession(request, env);
    if (!session) {
      if (path.startsWith('/api/')) {
        return jsonResponse({ error: 'Non autorisé' }, 401);
      }
      return Response.redirect(`${url.origin}/login.html`, 302);
    }

    // 4. Routes API Protégées
    if (path === '/api/me') {
      return jsonResponse({ username: session.username, role: session.role });
    }
    if (path === '/api/logout' && request.method === 'POST') {
      return handleLogout(request, env);
    }
    if (path === '/api/hunt' && request.method === 'POST') {
      return handleHunt(request, env);
    }
    if (path === '/api/prospects' && request.method === 'GET') {
      return handleGetProspects(url, env);
    }
    if (path === '/api/prospects/send' && request.method === 'POST') {
      return handleSendEmail(request, env);
    }
    if (path === '/api/prospects/status' && request.method === 'POST') {
      return handleUpdateStatus(request, env);
    }

    // 5. Routes Gestion Équipe (Master Admin uniquement)
    if (path.startsWith('/api/team')) {
      if (session.role !== 'master') {
        return jsonResponse({ error: 'Accès réservé au Master Admin' }, 403);
      }
      if (request.method === 'GET') return handleGetTeam(env);
      if (request.method === 'POST') return handleCreateTeamUser(request, env);
      if (request.method === 'DELETE') return handleDeleteTeamUser(url, env);
    }

    // Protection de la page equipe.html pour non-master
    if (path === '/equipe.html' && session.role !== 'master') {
      return Response.redirect(`${url.origin}/index.html`, 302);
    }

    // Redirection racine vers index.html
    if (path === '/') {
      return env.ASSETS.fetch(new Request(`${url.origin}/index.html`, request));
    }

    return env.ASSETS.fetch(request);
  }
};

// --- AUTHENTIFICATION & ÉQUIPE ---

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function handleLogin(request, env) {
  const { username, password } = await request.json();
  let role = null;
  let validUser = null;

  if (password && env.MASTER_ADMIN_PASSWORD && password === env.MASTER_ADMIN_PASSWORD) {
    role = 'master';
    validUser = username?.trim() || 'Diane (Master)';
  } else if (username && password) {
    const hash = await sha256(password);
    const user = await env.DB_PROSPECTION.prepare(
      'SELECT username, role FROM team_users WHERE username = ? AND password_hash = ? AND active = 1'
    ).bind(username.trim(), hash).first();
    if (user) {
      role = user.role;
      validUser = user.username;
    }
  }

  if (!role) {
    return jsonResponse({ error: 'Identifiants invalides' }, 401);
  }

  const token = crypto.randomUUID();
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 jours
  await env.DB_PROSPECTION.prepare(
    'INSERT INTO sessions (token, username, role, expires_at) VALUES (?, ?, ?, ?)'
  ).bind(token, validUser, role, expiresAt).run();

  return new Response(JSON.stringify({ ok: true, role }), {
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': `pd_session=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=604800`
    }
  });
}

async function verifySession(request, env) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/pd_session=([a-zA-Z0-9-]+)/);
  if (!match) return null;

  const session = await env.DB_PROSPECTION.prepare(
    'SELECT username, role, expires_at FROM sessions WHERE token = ?'
  ).bind(match[1]).first();

  if (!session || session.expires_at < Date.now()) return null;
  return session;
}

async function handleLogout(request, env) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/pd_session=([a-zA-Z0-9-]+)/);
  if (match) {
    await env.DB_PROSPECTION.prepare('DELETE FROM sessions WHERE token = ?').bind(match[1]).run();
  }
  return new Response(JSON.stringify({ ok: true }), {
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': 'pd_session=; Path=/; HttpOnly; Secure; Max-Age=0'
    }
  });
}

async function handleGetTeam(env) {
  const { results } = await env.DB_PROSPECTION.prepare(
    'SELECT id, username, role, active, created_at FROM team_users ORDER BY created_at DESC'
  ).all();
  return jsonResponse({ users: results });
}

async function handleCreateTeamUser(request, env) {
  const { username, password } = await request.json();
  if (!username || !password || password.length < 6) {
    return jsonResponse({ error: 'Nom d’utilisateur et mot de passe (min 6 car.) requis' }, 400);
  }
  const hash = await sha256(password);
  try {
    await env.DB_PROSPECTION.prepare(
      'INSERT INTO team_users (username, password_hash, role) VALUES (?, ?, ?)'
    ).bind(username.trim(), hash, 'agent').run();
    return jsonResponse({ ok: true });
  } catch (e) {
    return jsonResponse({ error: 'Cet identifiant existe déjà' }, 400);
  }
}

async function handleDeleteTeamUser(url, env) {
  const id = url.searchParams.get('id');
  await env.DB_PROSPECTION.prepare('DELETE FROM team_users WHERE id = ?').bind(id).run();
  return jsonResponse({ ok: true });
}

// --- MOTEUR APIFY MAISON + NYXIA ---

async function handleHunt(request, env) {
  const { niche, city, limit = 10 } = await request.json();
  const maxItems = Math.min(Number(limit) || 10, 40);

  // 1. Appel Google Places API (New)
  const placesRes = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': env.GOOGLE_PLACES_API_KEY,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.rating,places.userRatingCount,places.reviews,places.regularOpeningHours,places.photos'
    },
    body: JSON.stringify({
      textQuery: `${niche} à ${city}`,
      languageCode: 'fr',
      maxResultCount: Math.min(maxItems, 20)
    })
  });

  const placesData = await placesRes.json();
  const places = placesData.places || [];
  const processed = [];

  for (const place of places) {
    // Vérifier si déjà en base
    const exists = await env.DB_PROSPECTION.prepare('SELECT id FROM prospects WHERE place_id = ?').bind(place.id).first();
    if (exists) continue;

    // 2. Analyse des signaux Google Business délaissé
    const reasons = [];
    let score = 0;

    if (!place.websiteUri) {
      score += 35;
      reasons.push('Aucun site web relié à la fiche Google');
    }
    if (!place.regularOpeningHours) {
      score += 20;
      reasons.push('Horaires d’ouverture absents sur Google');
    }
    if ((place.userRatingCount || 0) < 15) {
      score += 15;
      reasons.push(`Faible volume d’avis (${place.userRatingCount || 0} avis)`);
    }
    const unanswered = (place.reviews || []).filter(r => !r.ownerResponse).length;
    if (unanswered > 0) {
      score += 20;
      reasons.push(`${unanswered} avis récents sans réponse du propriétaire`);
    }

    // 3. Extraction site web via Cloudflare Browser Rendering REST API
    let extractedEmail = '';
    let emailSource = '';
    let hasSchemaOrg = 0;
    let screenshotKey = '';

    if (place.websiteUri) {
      try {
        const crawl = await inspectWebsiteWithCloudflare(place.websiteUri, place.id, env);
        extractedEmail = crawl.email || '';
        emailSource = extractedEmail ? place.websiteUri : '';
        hasSchemaOrg = crawl.hasSchema ? 1 : 0;
        screenshotKey = crawl.screenshotKey || '';

        if (!hasSchemaOrg) {
          score += 15;
          reasons.push('Site invisible pour ChatGPT / IA (absence de données structurées Schema.org)');
        }
      } catch (err) {
        reasons.push('Site web lent ou inaccessible lors de l’audit');
      }
    }

    // Ne retenir que les fiches ayant au moins une lacune notable
    if (score < 15) continue;

    // 4. Rédaction du courriel sans spam par NyXia via OpenRouter
    const draft = await generateNyxiaEmail({
      name: place.displayName?.text || 'Entreprise',
      niche,
      city,
      website: place.websiteUri || 'Aucun site',
      email: extractedEmail,
      reasons
    }, env);

    await env.DB_PROSPECTION.prepare(`
      INSERT INTO prospects (
        place_id, business_name, niche, city, address, phone, website,
        email, email_source, rating, review_count, neglect_score, neglect_reasons,
        has_schema_org, screenshot_key, email_subject, email_body, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'to_review')
    `).bind(
      place.id,
      place.displayName?.text || '',
      niche,
      city,
      place.formattedAddress || '',
      place.nationalPhoneNumber || '',
      place.websiteUri || '',
      extractedEmail,
      emailSource,
      place.rating || 0,
      place.userRatingCount || 0,
      score,
      JSON.stringify(reasons),
      hasSchemaOrg,
      screenshotKey,
      draft.subject,
      draft.body
    ).run();

    processed.push(place.displayName?.text);
  }

  return jsonResponse({ ok: true, found: places.length, added: processed.length, businesses: processed });
}

async function inspectWebsiteWithCloudflare(targetUrl, placeId, env) {
  const baseApi = `https://api.cloudflare.com/client/v4/accounts/${env.CLOUDFLARE_ACCOUNT_ID}/browser-rendering`;
  const headers = {
    'Authorization': `Bearer ${env.CLOUDFLARE_API_TOKEN}`,
    'Content-Type': 'application/json'
  };

  // Extraction du contenu HTML pour trouver le courriel et Schema.org
  const contentRes = await fetch(`${baseApi}/content`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ url: targetUrl, rejectResourceTypes: ['image', 'media', 'font'] })
  });
  const contentJson = await contentRes.json();
  const html = contentJson.result || '';

  const emailMatch = html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  const validEmails = emailMatch.filter(e => !e.endsWith('.png') && !e.endsWith('.jpg') && !e.includes('sentry') && !e.includes('wixpress'));
  const hasSchema = html.includes('application/ld+json') && (html.includes('LocalBusiness') || html.includes('HairSalon') || html.includes('Organization'));

  // Capture d'écran enregistrée dans R2
  let screenshotKey = '';
  const shotRes = await fetch(`${baseApi}/screenshot`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      url: targetUrl,
      viewport: { width: 1280, height: 800 },
      screenshotOptions: { type: 'webp', quality: 80 }
    })
  });

  if (shotRes.ok) {
    const imgBuffer = await shotRes.arrayBuffer();
    screenshotKey = `audits/${placeId}.webp`;
    await env.R2_PROSPECTION.put(screenshotKey, imgBuffer, {
      httpMetadata: { contentType: 'image/webp' }
    });
  }

  return {
    email: validEmails[0] || '',
    hasSchema,
    screenshotKey
  };
}

async function generateNyxiaEmail(prospect, env) {
  const prompt = `Tu es NyXia, l'assistante stratégique de Diane Boyer chez Pont Digital (agence de visibilité locale au Québec).
Rédige un courriel B2B de premier contact court, chaleureux, ultra-transparent et 100 % conforme à la loi canadienne anti-spam (Loi C-28).

DONNÉES DU PROSPECT :
- Entreprise : ${prospect.name}
- Secteur : ${prospect.niche} à ${prospect.city}
- Site web : ${prospect.website}
- Lacunes relevées : ${prospect.reasons.join(' | ')}

RÈGLES OBLIGATOIRES :
1. Dès la première phrase, indique clairement comment nous avons trouvé leur adresse courriel publique (ex: "J'ai trouvé votre adresse courriel publique sur votre site ${prospect.website} en effectuant une recherche locale sur les ${prospect.niche} à ${prospect.city}.").
2. Explique honnêtement pourquoi tu leur écris en citant 1 ou 2 constats factuels précis relevés ci-dessus (sans jugement ni pression commerciale).
3. Aucun lien de vente agressif, ton humain et respectueux, signature : Diane Boyer — Pont Digital.
4. Réponds UNIQUEMENT au format JSON strict : {"subject": "...", "body": "..."}`;

  const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: 'google/gemini-2.5-flash',
      messages: [{ role: 'user', content: prompt }],
      response_format: { type: 'json_object' }
    })
  });

  const data = await res.json();
  try {
    return JSON.parse(data.choices[0].message.content);
  } catch {
    return {
      subject: `Visibilité locale de ${prospect.name} à ${prospect.city}`,
      body: `Bonjour,\n\nJ'ai trouvé votre adresse courriel publique sur votre site (${prospect.website}) lors d'une recherche sur les entreprises de votre secteur à ${prospect.city}.\n\nEn consultant votre présence en ligne, j'ai remarqué quelques éléments faciles à optimiser : ${prospect.reasons.join(', ')}.\n\nSi vous souhaitez en discuter sans engagement, il me fera plaisir d'échanger.\n\nCordialement,\nDiane Boyer — Pont Digital`
    };
  }
}

// --- GESTION PROSPECTS & ENVOI RESEND ---

async function handleGetProspects(url, env) {
  const status = url.searchParams.get('status') || 'to_review';
  const { results } = await env.DB_PROSPECTION.prepare(
    'SELECT * FROM prospects WHERE status = ? ORDER BY neglect_score DESC, created_at DESC'
  ).bind(status).all();
  return jsonResponse({ prospects: results });
}

async function handleSendEmail(request, env) {
  const { id, to, subject, body } = await request.json();
  if (!to || !subject || !body) {
    return jsonResponse({ error: 'Adresse courriel, objet et message requis' }, 400);
  }

  const resendRes = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: env.FROM_EMAIL,
      reply_to: 'nyxia@pont-digital.com',
      to: [to.trim()],
      subject,
      text: body
    })
  });

  if (!resendRes.ok) {
    const err = await resendRes.text();
    return jsonResponse({ error: `Erreur Resend : ${err}` }, 500);
  }

  await env.DB_PROSPECTION.prepare(
    "UPDATE prospects SET email = ?, email_subject = ?, email_body = ?, status = 'sent', sent_at = CURRENT_TIMESTAMP WHERE id = ?"
  ).bind(to.trim(), subject, body, id).run();

  return jsonResponse({ ok: true });
}

async function handleUpdateStatus(request, env) {
  const { id, status } = await request.json();
  await env.DB_PROSPECTION.prepare('UPDATE prospects SET status = ? WHERE id = ?').bind(status, id).run();
  return jsonResponse({ ok: true });
}

async function serveR2File(key, env) {
  const obj = await env.R2_PROSPECTION.get(key);
  if (!obj) return new Response('Introuvable', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  return new Response(obj.body, { headers });
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
