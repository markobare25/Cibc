import React, { useState, useRef, useEffect } from 'react';
import { ALL_COUNTRIES, CountryItem } from '../../data/countries';
import { Search, ChevronDown, Check, X } from 'lucide-react';

interface SearchableCountrySelectProps {
  value: string; // country name or dial code
  onChange: (country: CountryItem) => void;
  showDialCodeInLabel?: boolean;
  placeholder?: string;
  theme?: 'dark' | 'light';
  error?: string;
  id?: string;
}

export const SearchableCountrySelect: React.FC<SearchableCountrySelectProps> = ({
  value,
  onChange,
  showDialCodeInLabel = false,
  placeholder = 'Select country',
  theme = 'light',
  error,
  id,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Find currently selected country
  const selectedCountry = ALL_COUNTRIES.find(
    (c) =>
      c.name.toLowerCase() === value.toLowerCase() ||
      `${c.name} (${c.dialCode})`.toLowerCase() === value.toLowerCase()
  );

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Focus search input when dropdown opens
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Filter countries alphabetically
  const filteredCountries = ALL_COUNTRIES.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.dialCode.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q)
    );
  });

  const handleSelect = (c: CountryItem) => {
    onChange(c);
    setIsOpen(false);
    setSearchQuery('');
  };

  const isDark = theme === 'dark';

  const displayText = selectedCountry
    ? showDialCodeInLabel
      ? `${selectedCountry.name} (${selectedCountry.dialCode})`
      : selectedCountry.name
    : value || '';

  return (
    <div className="relative w-full" ref={containerRef} id={id}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between text-left transition-all ${
          isDark
            ? `px-3.5 py-2.5 bg-[#1E293B] rounded-xl text-xs ${
                displayText ? 'text-white font-medium' : 'text-slate-400'
              } ${
                error
                  ? 'border-2 border-red-500 bg-red-500/5 focus:ring-1 focus:ring-red-500'
                  : 'border border-[#334155] hover:border-slate-500 focus:ring-2 focus:ring-blue-500'
              }`
            : `px-3.5 py-2.5 bg-white rounded-xl text-xs sm:text-sm font-medium ${
                displayText ? 'text-[#222222]' : 'text-slate-400'
              } ${
                error
                  ? 'border-2 border-red-500 bg-red-50 focus:ring-1 focus:ring-red-500'
                  : 'border border-[#E0E0E0] hover:border-slate-400 focus:ring-2 focus:ring-[#A81932]'
              }`
        }`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="truncate pr-2">{displayText || placeholder}</span>
        <ChevronDown
          size={16}
          className={`shrink-0 transition-transform ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          } ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          className={`absolute left-0 right-0 mt-1.5 z-50 rounded-2xl shadow-2xl border overflow-hidden animate-fadeIn ${
            isDark
              ? 'bg-[#0F172A] border-[#334155] text-slate-100'
              : 'bg-white border-[#E0E0E0] text-[#222222]'
          }`}
          style={{ maxHeight: '320px' }}
        >
          {/* Search Header */}
          <div
            className={`p-2.5 border-b sticky top-0 z-10 ${
              isDark ? 'bg-[#0F172A] border-[#1E293B]' : 'bg-[#F8F9FA] border-[#E0E0E0]'
            }`}
          >
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                isDark
                  ? 'bg-[#1E293B] border-[#334155] text-white'
                  : 'bg-white border-[#E0E0E0] text-[#222222]'
              }`}
            >
              <Search
                size={14}
                className={`shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-400'}`}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country or code..."
                className="w-full bg-transparent text-xs focus:outline-none placeholder-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-slate-200 p-0.5"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Countries List */}
          <ul
            role="listbox"
            className="max-h-60 overflow-y-auto divide-y divide-transparent p-1.5 focus:outline-none"
          >
            {filteredCountries.length === 0 ? (
              <li
                className={`p-4 text-center text-xs ${
                  isDark ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                No countries found matching "{searchQuery}"
              </li>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = selectedCountry?.name === c.name;
                return (
                  <li
                    key={c.code + '-' + c.name}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(c)}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                      isSelected
                        ? isDark
                          ? 'bg-blue-600/20 text-blue-400 font-semibold'
                          : 'bg-rose-50 text-[#A81932] font-bold'
                        : isDark
                        ? 'hover:bg-[#1E293B] text-slate-200'
                        : 'hover:bg-slate-100 text-[#222222]'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="truncate">{c.name}</span>
                      {showDialCodeInLabel && (
                        <span className={`text-[11px] font-mono shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                          ({c.dialCode})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      {!showDialCodeInLabel && (
                        <span
                          className={`text-[11px] font-mono px-1.5 py-0.5 rounded ${
                            isDark
                              ? 'bg-[#1E293B] text-slate-400'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {c.dialCode}
                        </span>
                      )}
                      {isSelected && (
                        <Check
                          size={14}
                          className={isDark ? 'text-blue-400' : 'text-[#A81932]'}
                        />
                      )}
                    </div>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
