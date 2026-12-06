'use client';

import React from 'react';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="bg-neutral-950 border-t border-neutral-800 text-neutral-400 mt-auto pt-14 pb-24 sm:pb-12 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
          <div className="md:col-span-2 space-y-4">
            <span className="text-base font-semibold tracking-[0.18em] uppercase text-white">
              P80 Legacy
            </span>
            <p className="text-neutral-400 text-sm leading-relaxed max-w-md">
              Het digitale levensverhaal van iedere Nederlandse P80 Volvo. De auto is de hoofdpersoon, iedere eigenaar voegt een hoofdstuk toe.
            </p>
          </div>

          <div>
            <h4 className="text-white font-medium mb-4 text-xs uppercase tracking-[0.14em]">
              Modellen
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/register?model=850" className="hover:text-white transition-colors">
                  Volvo 850
                </Link>
              </li>
              <li>
                <Link href="/register?model=S70" className="hover:text-white transition-colors">
                  Volvo S70
                </Link>
              </li>
              <li>
                <Link href="/register?model=V70" className="hover:text-white transition-colors">
                  Volvo V70 (P80)
                </Link>
              </li>
              <li>
                <Link href="/register?model=C70" className="hover:text-white transition-colors">
                  Volvo C70 (1e generatie)
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white font-medium mb-4 text-xs uppercase tracking-[0.14em]">
              Archief
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link href="/register" className="hover:text-white transition-colors">
                  Overlevingsregister
                </Link>
              </li>
              <li>
                <Link href="/zoeken" className="hover:text-white transition-colors">
                  Zoeken in archief
                </Link>
              </li>
              <li>
                <Link href="/profiel" className="hover:text-white transition-colors">
                  Rollen &amp; verificatie
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white transition-colors">
                  Beheer
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-neutral-800 pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-neutral-500">
          <div>&copy; 2026 P80 Legacy. Archief voor P80 Volvo&apos;s in Nederland.</div>
          <div>Gebaseerd op RDW Open Data</div>
        </div>
      </div>
    </footer>
  );
}
