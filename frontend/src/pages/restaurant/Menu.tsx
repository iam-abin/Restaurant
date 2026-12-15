import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Alert } from '@mui/material';
import { RestaurantMenu } from '@mui/icons-material';
import ApiErrorState from '../../components/common/ApiErrorState';
import { BranchMenuCardSkeleton } from '../../components/shimmer';

import { useAppDispatch, useAppSelector } from '../../redux/hooks';
import { fetchMenus } from '../../redux/thunk/menusThunk';
import { fetchMyRestaurant } from '../../redux/thunk/restaurantThunk';
import { IMenu, UserRole } from '../../types';
import MenuModal from '../../components/modal/MenuModal';
import MenuCard from '../../components/cards/MenuCard';
import usePagination from '../../hooks/usePagination';
import PaginationButtons from '../../components/pagination/PaginationButtons';
import CustomButton from '../../components/Button/CustomButton';
import { DEFAULT_LIMIT_VALUE } from '../../constants';
import { checkRole } from '../../utils';

const Menu: React.FC = () => {
    const dispatch = useAppDispatch();
    const navigate = useNavigate();
    const { currentPage, handlePageChange, totalNumberOfPages, setTotalNumberOfPages } = usePagination({});
    const [isAddMenuOpen, setIsAddMenuOpen] = useState<boolean>(false);
    const handleAddMenuOpen = (): void => setIsAddMenuOpen(true);
    const handleAddMenuClose = (): void => setIsAddMenuOpen(false);

    const authData = useAppSelector((state) => state.authReducer.authData);
    const {
        restaurantData,
        status: restaurantStatus,
        error: restaurantError,
    } = useAppSelector((state) => state.restaurantReducer);
    const {
        menusData: menus,
        status: menusStatus,
        error: menusError,
    } = useAppSelector((state) => state.menusReducer);

    const canManageMenu =
        checkRole(UserRole.BRANCH_ADMIN, authData?.role) || checkRole(UserRole.RESTAURANT, authData?.role);

    const handleMenusDispatch = (restaurantId: string): void => {
        dispatch(
            fetchMenus({
                restaurantId,
                setTotalNumberOfPages,
                currentPage,
                limit: DEFAULT_LIMIT_VALUE,
            }),
        );
    };

    useEffect(() => {
        const restId = restaurantData?.restaurant._id;
        if (restId) {
            handleMenusDispatch(restId);
        }
    }, [dispatch, restaurantData, currentPage]);

    const isLoadingMenu = menusStatus === 'loading' || (!restaurantData && restaurantStatus === 'loading');
    const isMenuFailed = menusStatus === 'failed' || (!restaurantData && restaurantStatus === 'failed');
    const errorMessage = menusError || restaurantError || 'Unable to load branch menu.';

    const handleRetry = (): void => {
        const restId = restaurantData?.restaurant._id;
        if (restId) {
            handleMenusDispatch(restId);
        } else {
            dispatch(fetchMyRestaurant());
        }
    };
    return (
        <div className="space-y-4">
            <div className="flex flex-wrap justify-between items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900">
                    {canManageMenu ? 'Available Menu' : 'Menu Availability'}
                </h1>
                {canManageMenu && <CustomButton onClick={handleAddMenuOpen}>Add menu</CustomButton>}
            </div>

            {!canManageMenu && (
                <Alert severity="info" sx={{ borderRadius: '12px' }}>
                    Executive view: You can toggle menu item availability (open/close). Only your Branch Admin
                    can add or edit menu items.
                </Alert>
            )}
            {/* Menu list */}
            {isLoadingMenu ? (
                <div className="flex flex-col gap-3 items-center my-4">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <BranchMenuCardSkeleton key={idx} />
                    ))}
                </div>
            ) : isMenuFailed ? (
                <div className="bg-white rounded-2xl border border-rose-200/90 shadow-sm my-6">
                    <ApiErrorState message={errorMessage} onRetry={handleRetry} />
                </div>
            ) : menus && menus.length > 0 ? (
                <div className=" flex flex-col gap-2 items-center my-4">
                    {/* <div className="flex flex-wrap justify-center gap-5 mx-5 bg-green-300"> */}
                    {menus.map((menu: IMenu) => (
                        <MenuCard key={menu._id} menu={menu} />
                    ))}
                    <div className="flex justify-center my-10">
                        <PaginationButtons
                            handlePageChange={handlePageChange}
                            numberOfPages={totalNumberOfPages}
                            currentPage={currentPage}
                        />
                    </div>
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center h-screen">
                    <div className="flex flex-col items-center p-6 bg-white rounded shadow-lg">
                        <RestaurantMenu className="text-red-500" style={{ fontSize: 80 }} />
                        <h1 className="mt-4 text-2xl font-semibold text-gray-800">Menu Not Available</h1>
                        <p className="mt-2 text-gray-600">
                            Sorry, the menu you&apos;re looking for is currently unavailable.
                        </p>
                        <CustomButton onClick={() => navigate('/')}>Back to Home</CustomButton>
                    </div>
                </div>
            )}

            {/* Modal */}
            {isAddMenuOpen && (
                <MenuModal
                    isOpen={isAddMenuOpen}
                    handleMenusDispatch={handleMenusDispatch}
                    handleClose={handleAddMenuClose}
                />
            )}
        </div>
    );
};

export default Menu;
