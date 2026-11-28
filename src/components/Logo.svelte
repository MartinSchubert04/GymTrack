<script lang="ts">
  // Logo de GymTrack: mancuerna sobre un cuadrado redondeado. En la app es monocromo con los
  // colores del tema (fondo = color del texto, mancuerna = fondo); public/icon.svg es la
  // version fija en blanco y negro.
  let { size = 28 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 512 512" aria-label="GymTrack" role="img">
  <rect width="512" height="512" rx="112" class="bg" />
  <g class="fg">
    <rect x="172" y="240" width="168" height="32" rx="10" />
    <rect x="128" y="160" width="48" height="192" rx="18" />
    <rect x="336" y="160" width="48" height="192" rx="18" />
    <rect x="86" y="198" width="36" height="116" rx="14" />
    <rect x="390" y="198" width="36" height="116" rx="14" />
    <rect x="62" y="238" width="30" height="36" rx="9" />
    <rect x="420" y="238" width="30" height="36" rx="9" />
  </g>
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
  .bg {
    fill: var(--text);
  }
  .fg {
    fill: var(--bg);
  }
</style>
