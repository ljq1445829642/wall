import React from 'react';
import { AugmentId } from '../game/types';

interface AugmentInkArtProps {
  augmentId: AugmentId;
  className?: string;
}

/**
 * Bespoke hand-inked gouache/sumi-ink SVG illustrations for every single one of the 16 roguelike augments.
 * Thick #080a0e contour strokes, layered matte pigments, and warm ink highlights.
 */
export const AugmentInkArt: React.FC<AugmentInkArtProps> = ({
  augmentId,
  className = 'h-14 w-14',
}) => {
  switch (augmentId) {
    // 1. 磁石护臂 (Magnetic Rails) — Forged U-magnet gauntlet with bronze bolts & flux arcs
    case 'magnetic_rails':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M16 14 V34 C16 44, 23 51, 32 51 C41 51, 48 44, 48 34 V14 H38 V33 C38 38, 35.5 41, 32 41 C28.5 41, 26 38, 26 33 V14 Z"
            fill="#b87c3e"
            stroke="#080a0e"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <rect x="16" y="14" width="10" height="8" fill="#d9584a" stroke="#080a0e" strokeWidth="2.4" />
          <rect x="38" y="14" width="10" height="8" fill="#5e96d4" stroke="#080a0e" strokeWidth="2.4" />
          <path d="M29 10 L32 16 L30 16 L34 23" fill="none" stroke="#f7dc88" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M11 26 C8 22, 8 16, 12 12 M53 26 C56 22, 56 16, 52 12" fill="none" stroke="#e5bd77" strokeWidth="2" strokeLinecap="round" />
          <circle cx="21" cy="39" r="1.7" fill="#f7dca4" stroke="#080a0e" strokeWidth="1.2" />
          <circle cx="43" cy="39" r="1.7" fill="#f7dca4" stroke="#080a0e" strokeWidth="1.2" />
        </svg>
      );

    // 2. 余烬愈伤 (Repair Core) — Warm ember censer lantern cradling glowing healing core
    case 'repair_core':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon
            points="32,9 49,21 44,47 20,47 15,21"
            fill="#8a522a"
            stroke="#080a0e"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M32 18 C36 24, 41 28, 40 35 C40 40, 36.5 43, 32 43 C27.5 43, 24 40, 24 35 C24 29, 28 25, 32 18 Z"
            fill="#e58442"
            stroke="#080a0e"
            strokeWidth="2.2"
          />
          <path d="M32 27 V38 M26.5 32.5 H37.5" stroke="#fff0c4" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="22" y="47" width="20" height="7" rx="1.5" fill="#d4a054" stroke="#080a0e" strokeWidth="2.4" />
          <circle cx="22" cy="14" r="2.2" fill="#f7cf78" stroke="#080a0e" strokeWidth="1.3" />
          <circle cx="43" cy="13" r="1.8" fill="#f7cf78" stroke="#080a0e" strokeWidth="1.3" />
        </svg>
      );

    // 3. 破风疾行 (Hyper Velocity) — Winged bronze greave & sweeping wind ribbons
    case 'hyper_velocity':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M11 38 C21 36, 30 28, 37 14 C40 22, 38 30, 32 37 L53 33 C45 43, 33 49, 17 48 Z"
            fill="#d9a653"
            stroke="#080a0e"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path
            d="M19 29 C29 25, 37 17, 45 9 C45 18, 40 25, 31 30 Z"
            fill="#f7dc9c"
            stroke="#080a0e"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path d="M8 22 H24 M12 52 H44" stroke="#e5bd77" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="46" cy="43" r="4" fill="#c95b3c" stroke="#080a0e" strokeWidth="2" />
        </svg>
      );

    // 4. 连击共鸣 (Ricochet Overdrive) — Twin bronze chimes echoing around a resonant star prism
    case 'ricochet_overdrive':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="21" fill="none" stroke="#cfa052" strokeWidth="2" strokeDasharray="6 4" />
          <polyline
            points="12,44 26,18 39,40 52,16"
            fill="none"
            stroke="#f7dca4"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <polygon points="26,12 31,18 26,24 21,18" fill="#e5a94e" stroke="#080a0e" strokeWidth="2.2" />
          <polygon points="39,34 44,40 39,46 34,40" fill="#e5a94e" stroke="#080a0e" strokeWidth="2.2" />
          <circle cx="52" cy="16" r="4.5" fill="#f7ecbe" stroke="#080a0e" strokeWidth="2.2" />
        </svg>
      );

    // 5. 玄岩底盾 (Aegis Recharge) — Carved basalt ward slab & amber keystone seal
    case 'aegis_recharge':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon
            points="10,43 18,29 46,29 54,43 49,51 15,51"
            fill="#7b6852"
            stroke="#080a0e"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon
            points="22,13 42,13 46,29 18,29"
            fill="#c99950"
            stroke="#080a0e"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon points="32,17 37,23 32,37 27,23" fill="#f7dc96" stroke="#080a0e" strokeWidth="2" />
          <path d="M16 40 H48" stroke="#080a0e" strokeWidth="2.2" />
        </svg>
      );

    // 6. 凝神蓄力 (Swift Charge) — Focused jade bow-sight blade & spirit rings
    case 'swift_charge':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="32" cy="32" r="19" fill="#18382c" stroke="#5fb88a" strokeWidth="2.4" />
          <path
            d="M17 47 L47 17"
            stroke="#a8ebc8"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <polygon
            points="49,15 39,17 47,25"
            fill="#e5f7ed"
            stroke="#080a0e"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32" r="8.5" fill="none" stroke="#f0d38c" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="32" cy="32" r="3" fill="#5fb88a" stroke="#080a0e" strokeWidth="1.6" />
        </svg>
      );

    // 7. 铁壁架势 (Iron Bastion) — Riveted jade-iron tower shield with twin crossed bars
    case 'iron_bastion':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M15 12 H49 V34 C49 45, 32 54, 32 54 C32 54, 15 45, 15 34 Z"
            fill="#3f8564"
            stroke="#080a0e"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M21 18 H43 V33 C43 40, 32 47, 32 47 C32 47, 21 40, 21 33 Z"
            fill="#7bd1a6"
            stroke="#080a0e"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M32 18 V47 M21 29 H43" stroke="#080a0e" strokeWidth="2.4" />
          <circle cx="32" cy="29" r="4" fill="#f0d38c" stroke="#080a0e" strokeWidth="1.8" />
        </svg>
      );

    // 8. 连弩精通 (Plasma Capacitor) — Mechanical repeater crossbow with 3 emerald-tipped bolts
    case 'plasma_capacitor':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M12 24 C20 14, 44 14, 52 24"
            fill="none"
            stroke="#5fb88a"
            strokeWidth="4.2"
            strokeLinecap="round"
          />
          <path d="M12 24 L32 34 L52 24" fill="none" stroke="#f0d38c" strokeWidth="1.8" />
          <rect x="28" y="16" width="8" height="36" rx="2" fill="#8f6338" stroke="#080a0e" strokeWidth="2.6" />
          {/* Three bolts */}
          <path d="M22 10 V32 M32 7 V30 M42 10 V32" stroke="#b6f5d4" strokeWidth="2.5" strokeLinecap="round" />
          <polygon points="22,6 25,12 19,12" fill="#5fb88a" stroke="#080a0e" strokeWidth="1.4" />
          <polygon points="32,4 35,10 29,10" fill="#f7de7e" stroke="#080a0e" strokeWidth="1.4" />
          <polygon points="42,6 45,12 39,12" fill="#5fb88a" stroke="#080a0e" strokeWidth="1.4" />
        </svg>
      );

    // 9. 乘风蓄势 (Momentum Master) — Surging war-banner & 3 ascending jade-gold stars
    case 'momentum_master':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path d="M16 52 V12" stroke="#d4a054" strokeWidth="3.6" strokeLinecap="round" />
          <path
            d="M17 14 C28 11, 38 18, 50 14 L44 26 L50 37 C38 33, 28 40, 17 37 Z"
            fill="#3e8c67"
            stroke="#080a0e"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon points="26,25 29,21 32,25 29,29" fill="#f7e094" stroke="#080a0e" strokeWidth="1.4" />
          <polygon points="36,23 39,19 42,23 39,27" fill="#f7e094" stroke="#080a0e" strokeWidth="1.4" />
          <path d="M22 46 C32 42, 42 46, 52 40" fill="none" stroke="#8de3b8" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );

    // 10. 破甲暴击 (Crit Prism) — Shattered sapphire prism pierced by keen spear-tip
    case 'crit_prism':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon
            points="32,8 50,24 44,50 20,50 14,24"
            fill="#28507a"
            stroke="#080a0e"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <polygon points="32,14 43,27 32,45 21,27" fill="#6cb4f0" stroke="#080a0e" strokeWidth="2" />
          <path d="M12 12 L52 52 M48 16 L36 28" stroke="#f7e28b" strokeWidth="3" strokeLinecap="round" />
          <circle cx="32" cy="30" r="4.5" fill="#fff0be" stroke="#080a0e" strokeWidth="1.8" />
        </svg>
      );

    // 11. 爆裂符文 (Volatile Shards) — Cracked azure-amber rune orb bursting with blast petals
    case 'volatile_shards':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon
            points="32,5 38,18 52,13 44,26 58,34 43,40 49,54 35,46 27,58 24,44 9,47 17,34 6,24 21,22 18,9 29,18"
            fill="#d9753b"
            stroke="#080a0e"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="32" r="11" fill="#4f94d4" stroke="#080a0e" strokeWidth="2.4" />
          <polyline points="28,24 34,31 29,34 36,41" fill="none" stroke="#fff3c4" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    // 12. 反击重盾 (Counter Guard) — Buckler rebounding incoming bolt into crescent sword-wave
    case 'counter_guard':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <circle cx="26" cy="37" r="15" fill="#467eb5" stroke="#080a0e" strokeWidth="2.8" />
          <circle cx="26" cy="37" r="7.5" fill="#b8dcff" stroke="#080a0e" strokeWidth="2" />
          <path
            d="M27 20 C36 10, 49 12, 54 24 C45 20, 38 22, 33 29 Z"
            fill="#f7d874"
            stroke="#080a0e"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M40 38 L53 47" stroke="#e06658" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    // 13. 分星双影 (Twin Split) — Twin celestial star-cores linked by orbital ink ribbon
    case 'twin_split':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <ellipse
            cx="32"
            cy="32"
            rx="23"
            ry="11"
            transform="rotate(-32 32 32)"
            fill="none"
            stroke="#90c2f2"
            strokeWidth="2.4"
            strokeDasharray="5 3"
          />
          <circle cx="21" cy="24" r="9.5" fill="#5ea4e0" stroke="#080a0e" strokeWidth="2.6" />
          <circle cx="43" cy="40" r="9.5" fill="#e5b357" stroke="#080a0e" strokeWidth="2.6" />
          <circle cx="18.5" cy="21" r="2.6" fill="#eef6ff" />
          <circle cx="40.5" cy="37" r="2.6" fill="#fff5d6" />
        </svg>
      );

    // 14. 红莲剑意 (Crimson Cleave) — Blazing crimson greatsword cleaving an anvil block with lotus flames
    case 'crimson_cleave':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <path
            d="M14 48 C10 38, 16 26, 28 21 C24 31, 30 38, 42 39 C35 49, 23 53, 14 48 Z"
            fill="#d94e45"
            stroke="#080a0e"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="49,8 54,13 28,44 20,36"
            fill="#f5a269"
            stroke="#080a0e"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <path d="M16 33 L31 48" stroke="#d4a054" strokeWidth="4" strokeLinecap="round" />
          <path d="M12 52 L22 42" stroke="#6b4426" strokeWidth="4.2" strokeLinecap="round" />
          <polygon points="36,48 48,44 54,54 40,56" fill="#6b7282" stroke="#080a0e" strokeWidth="2.2" />
        </svg>
      );

    // 15. 穿星之锋 (Pierce Matrix) — Astral lance puncturing cleanly through three stacked plates
    case 'pierce_matrix':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <rect x="16" y="17" width="32" height="6" rx="1" fill="#6d4854" stroke="#080a0e" strokeWidth="2.2" />
          <rect x="13" y="29" width="38" height="6" rx="1" fill="#8f4656" stroke="#080a0e" strokeWidth="2.2" />
          <rect x="16" y="41" width="32" height="6" rx="1" fill="#6d4854" stroke="#080a0e" strokeWidth="2.2" />
          <polygon
            points="32,5 38,20 35,56 29,56 26,20"
            fill="#f26b63"
            stroke="#080a0e"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <polygon points="32,9 35,21 32,46 29,21" fill="#ffd9c4" />
        </svg>
      );

    // 16. 荆棘战甲 (Thorns Bulwark) — Spiked crimson-iron pauldrons wreathed in sharp counter thorns
    case 'thorns_bulwark':
    default:
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <polygon
            points="10,22 20,14 32,8 44,14 54,22 48,38 32,52 16,38"
            fill="#a3333d"
            stroke="#080a0e"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          {/* Outward Spikes */}
          <polygon points="10,22 4,14 15,17" fill="#f0c87a" stroke="#080a0e" strokeWidth="1.8" />
          <polygon points="54,22 60,14 49,17" fill="#f0c87a" stroke="#080a0e" strokeWidth="1.8" />
          <polygon points="32,8 32,2 37,11" fill="#f0c87a" stroke="#080a0e" strokeWidth="1.8" />
          <polygon points="16,38 7,41 14,31" fill="#f0c87a" stroke="#080a0e" strokeWidth="1.8" />
          <polygon points="48,38 57,41 50,31" fill="#f0c87a" stroke="#080a0e" strokeWidth="1.8" />
          <polygon points="32,19 41,30 32,43 23,30" fill="#de5b5b" stroke="#080a0e" strokeWidth="2" />
          <circle cx="32" cy="30" r="3.5" fill="#ffe2b8" stroke="#080a0e" strokeWidth="1.5" />
        </svg>
      );
  }
};
