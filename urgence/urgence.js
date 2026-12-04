document.querySelectorAll(".dossier-video video").forEach((video) => {
  const cacher = () => { video.closest(".dossier-video").hidden = true; };
  if (video.error) cacher();
  video.addEventListener("error", cacher);
});

document.querySelectorAll("[data-partage]").forEach((bouton) => {
  bouton.addEventListener("click", async () => {
    const dossier = document.getElementById(bouton.dataset.partage);
    const titre = dossier.querySelector("h2").textContent;
    const lien = location.href.split("#")[0] + "#" + dossier.id;

    if (navigator.share) {
      try {
        await navigator.share({ title: "Vrai ou faux ? " + titre, url: lien });
      } catch (erreur) {}
      return;
    }

    await navigator.clipboard.writeText(lien);
    bouton.textContent = "Lien copié !";
    setTimeout(() => { bouton.textContent = "Partager"; }, 2000);
  });
});

const dossierPartage = document.getElementById(location.hash.slice(1));
if (dossierPartage && dossierPartage.classList.contains("crise-dossier")) {
  dossierPartage.showPopover();
}
