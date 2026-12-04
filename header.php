<header class="nav">
  <a href="#" class="logo" data-header-link="home">
    <img src="#" alt="" class="logo-img" data-header-logo width="264" height="210">
    <span>Centre de Contrôle Aurora<small>Cellule de communication · Les Crackathons</small></span>
  </a>
  <button class="burger" aria-label="Ouvrir le menu" aria-expanded="false"><span></span><span></span></button>
  <nav class="menu">
    <a href="#" data-header-link="mission">La mission</a>
    <a href="#" data-header-link="crew">Équipage</a>
    <a href="#" data-header-link="transmissions">Transmissions</a>
    <a href="#" data-header-link="gallery">Galerie</a>
    <a href="#" data-header-link="eva">Suivi EVA</a>
    <a href="#" data-header-link="discovery">Découverte NOVA</a>
    <a href="#" data-header-link="dashboard">Tableau de bord</a>
    <a href="#" data-header-link="about">À propos</a>
    <a href="#" class="btn btn-sm btn-crise" data-header-link="crisis">Centre de crise</a>
    <a href="#" class="btn btn-sm" data-header-link="reports">Rapports Officiels</a>
    <button class="admin-auth" type="button" data-admin-auth>Accès cellule</button>
  </nav>
  <dialog class="shared-auth-dialog doc-dialog dialog-code" data-auth-dialog aria-labelledby="shared-auth-title">
    <form class="shared-auth-card doc" data-auth-form>
      <header class="doc-head shared-auth-head"><div><p class="mono doc-org">CCA · ACCÈS RESTREINT</p><h2 id="shared-auth-title">Connexion cellule</h2></div><button class="doc-fermer shared-auth-close" type="button" data-auth-close aria-label="Fermer">✕</button></header>
      <p class="shared-auth-copy">Une connexion donne accès aux panneaux d’administration de toutes les pages pendant cette session.</p>
      <label class="champ" for="shared-auth-code">Code d’accès
      <input id="shared-auth-code" name="code" type="password" autocomplete="current-password" required>
      </label>
      <p class="shared-auth-message" data-auth-message role="status" aria-live="polite"></p>
      <footer class="doc-actions"><button class="btn btn-ghost" type="button" data-auth-cancel>Annuler</button><button class="btn" type="submit" data-auth-submit>Se connecter</button></footer>
    </form>
  </dialog>
</header>
