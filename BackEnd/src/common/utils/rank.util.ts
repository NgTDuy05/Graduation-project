/**
 * Tính hạng học viên dựa trên tổng điểm tia sét (XP)
 */
export function computeRankTier(lightningPoints: number): string {
  if (lightningPoints >= 500) return 'Kim Cương';
  if (lightningPoints >= 250) return 'Vàng';
  if (lightningPoints >= 100) return 'Bạc';
  return 'Đồng';
}
