document.querySelectorAll(".dossier-video video").forEach((video) => {
  const cacher = () => { video.closest(".dossier-video").hidden = true; };
  if (video.error) cacher();
  video.addEventListener("error", cacher);
});
