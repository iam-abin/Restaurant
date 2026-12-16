import { useState } from 'react';
import { CircularProgress } from '@mui/material';
import AddShoppingCartOutlinedIcon from '@mui/icons-material/AddShoppingCartOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LocalFireDepartmentOutlinedIcon from '@mui/icons-material/LocalFireDepartmentOutlined';

import MenuModal from '../modal/MenuModal';
import { IMenu, IResponse, IUser, UserRole } from '../../types';
import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import ToggleButton from '../Button/ToggleButton';
import { checkRole, hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import { closeOpenMenuItemApi } from '../../api/apiMethods';
import { updateMenuItemCloseStatus } from '../../redux/slice/menusSlice';

interface IMenuCardProps {
    menu: IMenu;
    addItemToCartHandler?: (menuItemId: string) => Promise<void>;
    cartDisabled?: boolean;
}

const MenuCard: React.FC<IMenuCardProps> = ({ menu, addItemToCartHandler, cartDisabled = false }) => {
    const authData: IUser | null = useAppSelector((store) => store.authReducer.authData);
    const { showConfirmation } = useConfirmationContext();
    const dispatch = useAppDispatch();

    const isUser: boolean = checkRole(UserRole.USER, authData?.role);
    const isBranchManager: boolean =
        checkRole(UserRole.BRANCH_ADMIN, authData?.role) || checkRole(UserRole.RESTAURANT, authData?.role);
    const isBranchExecutive: boolean = checkRole(UserRole.BRANCH_EXECUTIVE, authData?.role);
    const isRestaurant: boolean = isBranchManager || isBranchExecutive;

    const [isEditMenuOpen, setIsEditMenuOpen] = useState(false);
    const [isAdding, setIsAdding] = useState(false);

    const handleEditMenuOpen = (): void => setIsEditMenuOpen(true);
    const handleEditMenuClose = (): void => setIsEditMenuOpen(false);

    const handleAddToCart = async (): Promise<void> => {
        if (!addItemToCartHandler || isAdding || menu.isClosed) return;
        setIsAdding(true);
        try {
            await addItemToCartHandler(menu._id);
        } finally {
            setIsAdding(false);
        }
    };

    const handleCloseOpen = async (menuItemId: string): Promise<void> => {
        try {
            const updatedMenuItem: IResponse | null = await closeOpenMenuItemApi(menuItemId);

            if (updatedMenuItem) {
                hotToastMessage(updatedMenuItem.message, 'success');
                const payload = updatedMenuItem.data as IMenu;
                dispatch(
                    updateMenuItemCloseStatus({
                        menuItemId,
                        isClosed: payload.isClosed,
                        branchDisabled: payload.branchDisabled,
                        globalDisabled: payload.globalDisabled,
                    }),
                );
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message, 'error');
        }
    };

    const handleCloseOpenButton = (menuItemId: string, isClosed: boolean): void => {
        showConfirmation({
            title: `Do you want to ${isClosed ? 'open' : 'close'} this menu`,
            description: 'Are you sure?',
            onAgree: () => handleCloseOpen(menuItemId),
            closeText: 'No',
            okayText: `Yes ${isClosed ? 'open' : 'close'}`,
        });
    };

    const effectivePrice = menu.salePrice && menu.salePrice > 0 ? menu.salePrice : menu.price;
    const hasDiscount = menu.price > effectivePrice;
    const savingsAmount = hasDiscount ? menu.price - effectivePrice : 0;
    const discountPercent = hasDiscount ? Math.round((savingsAmount / menu.price) * 100) : 0;

    // Customer Ordering Card View
    if (isUser) {
        return (
            <article
                className={`group bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 overflow-hidden flex flex-col ${
                    menu.isClosed ? 'opacity-80' : ''
                }`}
            >
                <div className="relative h-52 overflow-hidden bg-slate-100">
                    <img
                        src={menu.imageUrl}
                        alt={menu.name}
                        className={`w-full h-full object-cover transition-transform duration-500 ${
                            menu.isClosed ? 'grayscale' : 'group-hover:scale-105'
                        }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />

                    <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
                        {menu.featured && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 shadow">
                                <LocalFireDepartmentOutlinedIcon sx={{ fontSize: 13 }} />
                                Bestseller
                            </span>
                        )}
                        {hasDiscount && (
                            <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow">
                                {discountPercent}% OFF
                            </span>
                        )}
                    </div>

                    {menu.cuisine && (
                        <span className="absolute bottom-3 left-3 px-2.5 py-0.5 rounded-full bg-slate-950/75 backdrop-blur text-white text-[11px] font-semibold capitalize">
                            {menu.cuisine}
                        </span>
                    )}

                    {menu.isClosed && (
                        <div className="absolute inset-0 bg-slate-950/45 flex items-center justify-center">
                            <span className="px-3.5 py-1.5 rounded-full bg-white text-slate-900 text-xs font-bold shadow">
                                Currently Unavailable
                            </span>
                        </div>
                    )}
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap gap-1.5 mb-2">
                            {typeof menu.categoryId === 'object' && menu.categoryId?.name && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                    {menu.categoryId.name}
                                    {typeof menu.subCategoryId === 'object' && menu.subCategoryId?.name
                                        ? ` / ${menu.subCategoryId.name}`
                                        : ''}
                                </span>
                            )}
                        </div>

                        <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-orange-600 transition-colors">
                            {menu.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1.5 line-clamp-2 leading-relaxed">
                            {menu.description}
                        </p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-xl font-black text-slate-900">
                                    &#8377;{effectivePrice.toLocaleString('en-IN')}
                                </span>
                                {hasDiscount && (
                                    <span className="text-xs text-slate-400 line-through">
                                        &#8377;{menu.price.toLocaleString('en-IN')}
                                    </span>
                                )}
                            </div>
                            {hasDiscount && (
                                <p className="text-[11px] font-semibold text-emerald-700">
                                    Save &#8377;{savingsAmount.toLocaleString('en-IN')}
                                </p>
                            )}
                        </div>

                        <button
                            type="button"
                            disabled={menu.isClosed || isAdding || cartDisabled}
                            onClick={handleAddToCart}
                            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm ${
                                menu.isClosed || cartDisabled
                                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                    : 'bg-slate-900 hover:bg-orange-600 text-white active:scale-95 cursor-pointer'
                            }`}
                        >
                            {isAdding ? (
                                <CircularProgress size={14} color="inherit" />
                            ) : (
                                <AddShoppingCartOutlinedIcon sx={{ fontSize: 15 }} />
                            )}
                            <span>
                                {menu.isClosed
                                    ? 'Sold Out'
                                    : cartDisabled
                                      ? 'Ordering Paused'
                                      : isAdding
                                        ? 'Adding...'
                                        : 'Add to Cart'}
                            </span>
                        </button>
                    </div>
                </div>
            </article>
        );
    }

    // Branch Staff / Admin Management Card View
    return (
        <article className="w-full bg-white rounded-2xl border border-slate-200/90 shadow-sm hover:border-emerald-300 hover:shadow-md transition-all overflow-hidden flex flex-col justify-between">
            {menu && isBranchManager && !menu.isGlobal && isEditMenuOpen && (
                <MenuModal
                    initialValues={menu}
                    isEditMode={true}
                    isOpen={isEditMenuOpen}
                    handleClose={handleEditMenuClose}
                />
            )}

            <div className="flex flex-col sm:flex-row gap-4 p-4 sm:p-5 flex-1">
                <div className="relative w-full sm:w-40 h-44 sm:h-36 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <img
                        src={menu.imageUrl}
                        alt={menu.name}
                        className={`w-full h-full object-cover ${
                            menu.isClosed || menu.globalDisabled ? 'grayscale opacity-75' : ''
                        }`}
                    />
                    <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                        {menu.featured && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-bold shadow">
                                Featured
                            </span>
                        )}
                        {hasDiscount && (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold shadow">
                                {discountPercent}% OFF
                            </span>
                        )}
                    </div>
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                                {menu.name}
                            </h2>
                            <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                                    menu.globalDisabled || menu.isClosed
                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                }`}
                            >
                                <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                        menu.globalDisabled || menu.isClosed
                                            ? 'bg-rose-500'
                                            : 'bg-emerald-500'
                                    }`}
                                />
                                {menu.globalDisabled ? 'Off Globally' : menu.isClosed ? 'Closed' : 'Open'}
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {menu.isGlobal && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                    HQ Catalog
                                </span>
                            )}
                            {menu.cuisine && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 capitalize">
                                    {menu.cuisine}
                                </span>
                            )}
                            {typeof menu.categoryId === 'object' && menu.categoryId?.name && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                    {menu.categoryId.name}
                                    {typeof menu.subCategoryId === 'object' && menu.subCategoryId?.name
                                        ? ` / ${menu.subCategoryId.name}`
                                        : ''}
                                </span>
                            )}
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                            {menu.description}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        <div className="flex items-baseline gap-2">
                            <span className="text-lg font-extrabold text-slate-900">
                                &#8377;{effectivePrice.toLocaleString('en-IN')}
                            </span>
                            {hasDiscount && (
                                <span className="text-xs text-slate-400 line-through">
                                    &#8377;{menu.price.toLocaleString('en-IN')}
                                </span>
                            )}
                        </div>

                        {isRestaurant && (
                            <div className="flex items-center gap-2.5">
                                {menu.globalDisabled ? (
                                    <span className="px-3 py-1 rounded-lg text-xs font-semibold bg-rose-100 text-rose-700 border border-rose-200">
                                        Disabled by HQ
                                    </span>
                                ) : (
                                    <ToggleButton
                                        handleCloseOpenButton={() =>
                                            handleCloseOpenButton(menu._id, menu.isClosed)
                                        }
                                        isClosed={menu.isClosed}
                                    />
                                )}
                                {isBranchManager && !menu.isGlobal && (
                                    <button
                                        type="button"
                                        onClick={handleEditMenuOpen}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                                    >
                                        <EditOutlinedIcon sx={{ fontSize: 14 }} />
                                        Edit
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </article>
    );
};

export default MenuCard;
