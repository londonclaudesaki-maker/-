import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView } from '../types/phonetics';

interface TopBarProps {
  currentView: AppView;
  hasStarted: boolean;
  onNavigate: (view: AppView) => void;
  onPrimaryAction: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'paths', label: '学习路径' },
  { id: 'library', label: '音标总库' },
  { id: 'contrast', label: '易混对比' },
  { id: 'checkup', label: '发音体检' },
];

export function TopBar({
  currentView,
  hasStarted,
  onNavigate,
  onPrimaryAction,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (view: AppView) => {
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-hairline)] bg-[var(--surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => handleNav('paths')}
          className="font-display cursor-pointer whitespace-nowrap shrink-0 text-lg font-semibold tracking-tight text-[var(--text-primary)] transition-opacity hover:opacity-80"
        >
          舌尖美音
        </button>

        {/* Zone 2: 4 single-line text nav links */}
        <nav
          aria-label="主导航"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              currentView === item.id ||
              (item.id === 'library' && currentView === 'workbench');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm transition-colors ${
                  active
                    ? 'font-semibold text-[var(--accent-primary)]'
                    : 'font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 -bottom-[21px] left-0 h-[2px] bg-[var(--accent-primary)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + compact mobile menu toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onPrimaryAction();
            }}
            className="btn-primary cursor-pointer whitespace-nowrap shrink-0 rounded-lg px-4 py-2 text-sm font-semibold"
          >
            {hasStarted ? '继续学习' : '开始破冰'}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? '关闭菜单' : '打开导航菜单'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile collapsible navigation */}
      {mobileMenuOpen && (
        <nav
          aria-label="移动端导航"
          className="border-t border-[var(--border-hairline)] bg-[var(--surface)] px-4 py-2 md:hidden"
        >
          <div className="grid grid-cols-2 gap-1">
            {NAV_ITEMS.map((item) => {
              const active =
                currentView === item.id ||
                (item.id === 'library' && currentView === 'workbench');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`cursor-pointer rounded-lg px-3 py-2.5 text-left text-sm whitespace-nowrap ${
                    active
                      ? 'bg-[var(--accent-primary-soft)] font-semibold text-[var(--accent-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
