'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Database } from 'lucide-react';

export function Footer() {
  return (
    <footer className="bg-neutral-950 border-t border-neutral-800 text-neutral-400 mt-auto pt-12 pb-20 sm:pb-12 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          {/* Kolom 1: Visie */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg text-white tracking-tight">P80 Legacy</span>
              <span className="text-xs text-yellow-400 font-mono font-bold bg-neutral-900 px-2 py-0.5 rounded border border-neutral-800">
                v1.0 Blueprint
              </span>
            </div>
            <p className="text-neutral-300 font-serif italic text-base leading-relaxed max-w-lg">
              “Het digitale levensverhaal van iedere Nederlandse P80 Volvo. De auto is de hoofdpersoon. Iedere eigenaar voegt een hoofdstuk toe.”
            </p>
            <div className="flex items-center gap-4 text-xs text-neutral-400 pt-2">
              <span className="flex items-center gap-1.5">
                <Database className="w-4 h-4 text-blue-400" />
                RDW Open Data Basis
              </span>
              <span className="flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-400" />
                Geen Sociale Druk / Geen Likes
              </span>
            </div>
          </div>

          {/* Kolom 2: Modellen v1.0 */}
          <div>
            <h4 className="text-white font-semibold mb-3 text-xs uppercase tracking-wider">
              P80 Modellen (v1.0)
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/zoeken?model=850" className="hover:text-yellow-400 transition-colors">
                  Volvo 850 (T5 / T-5R / R / AWD)
                </Link>
              </li>
              <li>
                <Link href="/zoeken?model=S70" className="hover:text-yellow-400 transition-colors">
                  Volvo S70 (2.5T / T5 / R)
                </Link>
              </li>
              <li>
                <Link href="/zoeken?model=V70" className="hover:text-yellow-400 transition-colors">
                  Volvo V70 P80 (Classic / R AWD / Cross Country)
                </Link>
              </li>
              <li>
                <Link href="/zoeken?model=C70" className="hover:text-yellow-400 transition-colors">
                  Volvo C70 1e generatie (Coupé / Cabriolet)
                </Link>
              </li>
            </ul>
          </div>

          {/* Kolom 3: Filosofie */}
          <div>
            <h4 className="text-white font-semibold mb-3 text-xs uppercase tracking-wider">
              Kernfilosofie
            </h4>
            <p className="text-xs text-neutral-400 leading-relaxed mb-3">
              Geen forum. Geen marketplace. Geen knop om auto&apos;s willekeurig toe te voegen. Iedere auto wordt verankerd vanuit het RDW register.
            </p>
            <div className="bg-neutral-900 border border-neutral-800 rounded-lg p-2.5 text-[11px] text-neutral-300">
              <span className="font-semibold text-neutral-100">De regel:</span> De auto blijft bestaan in de app, ook wanneer eigenaren veranderen.
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-800/80 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
          <div>
            &copy; 2026 P80 Legacy — Archief voor klassieke P80 Volvo&apos;s in Nederland.
          </div>
          <div className="flex items-center gap-4">
            <Link href="/profiel" className="hover:text-neutral-300 transition-colors">
              Rollen & Verificatie
            </Link>
            <span>•</span>
            <Link href="/zoeken" className="hover:text-neutral-300 transition-colors">
              Zoeken op Kenteken
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
