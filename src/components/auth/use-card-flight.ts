import { type RefObject, useLayoutEffect, useRef } from "react";

type Point = { x: number; y: number };
type Flight = Point & { animation: Animation };

const DURATION = 560;
// Sedikit melewati tujuan lalu kembali, seperti kartu yang diletakkan.
const EASING = "cubic-bezier(0.3, 1.25, 0.4, 1)";

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Menerbangkan kartu dari tempat lamanya setiap kali ia berpindah kolom.
 * Kartu ditandai dengan `data-card`, posisinya dihitung terhadap `board` (harus `relative`).
 */
export function useCardFlight(board: RefObject<HTMLElement | null>) {
  const places = useRef(new Map<string, Point>());
  const flights = useRef(new Map<string, Flight>());
  const dropped = useRef(new Map<string, Point>());
  const boardWidth = useRef(0);

  // Sengaja tanpa daftar dependensi: kartu bisa bergeser di render mana pun.
  useLayoutEffect(() => {
    if (!board.current) return;
    // Setelah ukuran layar berubah, posisi lama tidak berarti lagi.
    const resized = boardWidth.current !== board.current.offsetWidth;
    boardWidth.current = board.current.offsetWidth;

    const next = new Map<string, Point>();
    for (const card of board.current.querySelectorAll<HTMLElement>("[data-card]")) {
      const id = card.dataset.card!;
      // offsetLeft dan offsetTop tidak terpengaruh transform yang sedang berjalan.
      const to = { x: card.offsetLeft, y: card.offsetTop };
      next.set(id, to);

      const last = places.current.get(id);
      const release = dropped.current.get(id);
      if (!last || resized || prefersReducedMotion()) continue;
      if (!release && last.x === to.x && last.y === to.y) continue;

      let from = release ? { x: last.x + release.x, y: last.y + release.y } : last;
      const flight = flights.current.get(id);
      if (!release && flight?.animation.playState === "running") {
        // Penerbangan sebelumnya belum selesai: lanjutkan dari posisi yang terlihat sekarang.
        const left = 1 - (flight.animation.effect?.getComputedTiming().progress ?? 1);
        from = { x: last.x + flight.x * left, y: last.y + flight.y * left };
        flight.animation.cancel();
      }
      const offset = { x: from.x - to.x, y: from.y - to.y };
      const animation = card.animate(
        [
          { transform: `translate(${offset.x}px, ${offset.y}px) rotate(2deg)`, zIndex: 20 },
          { transform: "translate(0, 0) rotate(0deg)", zIndex: 20 },
        ],
        { duration: DURATION, easing: EASING },
      );
      flights.current.set(id, { ...offset, animation });
    }
    places.current = next;
    dropped.current.clear();
  });

  /** Dipanggil saat kartu dilepas, supaya ia terbang dari titik lepasnya. */
  return (id: string, offset: Point) => void dropped.current.set(id, offset);
}
