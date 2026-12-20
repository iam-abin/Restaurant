import React from 'react';

export interface ISettingsSubTabItem<T extends string = string> {
    id: T;
    label: string;
    icon: React.ReactNode;
    badge?: string;
}

interface SettingsSubTabsProps<T extends string> {
    tabs: ISettingsSubTabItem<T>[];
    activeTab: T;
    onChange: (tabId: T) => void;
    accentColor?: 'indigo' | 'emerald';
    sticky?: boolean;
}

const SettingsSubTabs = <T extends string>({
    tabs,
    activeTab,
    onChange,
    accentColor = 'indigo',
    sticky = true,
}: SettingsSubTabsProps<T>) => {
    const activeTabClass =
        accentColor === 'emerald'
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'bg-indigo-600 text-white shadow-sm';

    const tabList = (
        <div
            role="tablist"
            aria-label="Settings sections"
            className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200/90 shadow-md shadow-slate-950/10 p-1.5 inline-flex flex-wrap items-center gap-1.5 w-full sm:w-auto"
        >
            {tabs.map((tab) => {
                const isActive = tab.id === activeTab;
                return (
                    <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onChange(tab.id)}
                        className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer flex-1 sm:flex-initial ${
                            isActive
                                ? activeTabClass
                                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                    >
                        <span className="inline-flex items-center shrink-0">{tab.icon}</span>
                        <span>{tab.label}</span>
                        {tab.badge && (
                            <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                                    isActive ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                                }`}
                            >
                                {tab.badge}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );

    if (!sticky) return tabList;

    return <div className="sticky top-16 z-20 pt-2 pb-1">{tabList}</div>;
};

export default SettingsSubTabs;
