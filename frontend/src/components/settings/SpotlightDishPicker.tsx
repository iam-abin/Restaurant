import React from 'react';
import ArrowDownwardOutlinedIcon from '@mui/icons-material/ArrowDownwardOutlined';
import ArrowUpwardOutlinedIcon from '@mui/icons-material/ArrowUpwardOutlined';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined';
import RestaurantMenuOutlinedIcon from '@mui/icons-material/RestaurantMenuOutlined';
import SearchOutlinedIcon from '@mui/icons-material/SearchOutlined';
import { IAdminProductItem, MAX_LANDING_SPOTLIGHT_DISHES } from '../../types';

interface SpotlightDishPickerProps {
    selectedDishIds: string[];
    selectedDishes: IAdminProductItem[];
    filteredDishes: IAdminProductItem[];
    dishSearch: string;
    disabled: boolean;
    onSearchChange: (value: string) => void;
    onToggleDish: (dishId: string) => void;
    onMoveDish: (index: number, direction: -1 | 1) => void;
}

const SpotlightDishPicker: React.FC<SpotlightDishPickerProps> = ({
    selectedDishIds,
    selectedDishes,
    filteredDishes,
    dishSearch,
    disabled,
    onSearchChange,
    onToggleDish,
    onMoveDish,
}) => {
    return (
        <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                        <RestaurantMenuOutlinedIcon fontSize="small" />
                    </div>
                    <div>
                        <h3 className="text-base font-extrabold text-slate-900">
                            Spotlight Dishes (Max {MAX_LANDING_SPOTLIGHT_DISHES})
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Choose up to 3 global dishes to rotate in the landing page Spotlight Dish card.
                        </p>
                    </div>
                </div>

                <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 self-start sm:self-auto">
                    {selectedDishIds.length} / {MAX_LANDING_SPOTLIGHT_DISHES} selected
                </span>
            </div>

            {selectedDishes.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    {selectedDishes.map((dish, idx) => (
                        <div
                            key={dish._id}
                            className="flex items-center justify-between gap-2.5 bg-white rounded-xl border border-slate-200 p-2.5 shadow-sm"
                        >
                            <div className="flex items-center gap-2.5 min-w-0">
                                <span className="w-5 h-5 rounded-md bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                                    #{idx + 1}
                                </span>
                                <img
                                    src={dish.imageUrl}
                                    alt={dish.name}
                                    className="w-10 h-10 rounded-lg object-cover shrink-0"
                                />
                                <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 truncate">{dish.name}</p>
                                    <p className="text-[11px] font-semibold text-emerald-700">
                                        &#8377;{dish.salePrice}
                                        {dish.categoryName ? ` · ${dish.categoryName}` : ''}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                    type="button"
                                    disabled={idx === 0 || disabled}
                                    onClick={() => onMoveDish(idx, -1)}
                                    className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                    title="Move up"
                                >
                                    <ArrowUpwardOutlinedIcon sx={{ fontSize: 14 }} />
                                </button>
                                <button
                                    type="button"
                                    disabled={idx === selectedDishes.length - 1 || disabled}
                                    onClick={() => onMoveDish(idx, 1)}
                                    className="p-1 rounded text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                    title="Move down"
                                >
                                    <ArrowDownwardOutlinedIcon sx={{ fontSize: 14 }} />
                                </button>
                                <button
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => onToggleDish(dish._id)}
                                    className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                                    title="Remove spotlight dish"
                                >
                                    <CloseOutlinedIcon sx={{ fontSize: 15 }} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div className="relative max-w-sm">
                <SearchOutlinedIcon
                    className="absolute left-3 top-2.5 text-slate-400"
                    sx={{ fontSize: 18 }}
                />
                <input
                    type="text"
                    value={dishSearch}
                    onChange={(e) => onSearchChange(e.target.value)}
                    placeholder="Search global dishes by name or category..."
                    className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-indigo-500"
                />
            </div>

            {filteredDishes.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                    No active global dishes match your search.
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-1">
                    {filteredDishes.map((dish) => {
                        const isSelected = selectedDishIds.includes(dish._id);
                        const atLimit = !isSelected && selectedDishIds.length >= MAX_LANDING_SPOTLIGHT_DISHES;

                        return (
                            <button
                                key={dish._id}
                                type="button"
                                disabled={disabled || atLimit}
                                onClick={() => onToggleDish(dish._id)}
                                className={`text-left rounded-xl border p-3 transition-all flex items-center justify-between gap-2.5 ${
                                    isSelected
                                        ? 'border-indigo-500 ring-2 ring-indigo-500/20 bg-indigo-50/40 cursor-pointer'
                                        : atLimit
                                          ? 'border-slate-200 opacity-50 cursor-not-allowed bg-slate-50'
                                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 cursor-pointer'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <img
                                        src={dish.imageUrl}
                                        alt={dish.name}
                                        className="w-11 h-11 rounded-lg object-cover shrink-0"
                                    />
                                    <div className="min-w-0">
                                        <p className="text-xs font-bold text-slate-900 truncate">
                                            {dish.name}
                                        </p>
                                        <p className="text-[11px] text-slate-500 truncate">
                                            &#8377;{dish.salePrice}
                                            {dish.categoryName
                                                ? ` · ${dish.categoryName}`
                                                : ` · ${dish.cuisine}`}
                                        </p>
                                    </div>
                                </div>

                                {isSelected && (
                                    <CheckCircleIcon
                                        className="text-indigo-600 shrink-0"
                                        sx={{ fontSize: 18 }}
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </section>
    );
};

export default SpotlightDishPicker;
