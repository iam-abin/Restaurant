import { useState } from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import MenuModal from '../modal/MenuModal';
import CustomButton from '../Button/CustomButton';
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
}

const MenuCard: React.FC<IMenuCardProps> = ({ menu, addItemToCartHandler }) => {
    const authData: IUser | null = useAppSelector((store) => store.authReducer.authData);
    const { showConfirmation } = useConfirmationContext();
    const dispatch = useAppDispatch();

    const isUser: boolean = checkRole(UserRole.USER, authData?.role);
    const isBranchManager: boolean =
        checkRole(UserRole.BRANCH_ADMIN, authData?.role) || checkRole(UserRole.RESTAURANT, authData?.role);
    const isBranchExecutive: boolean = checkRole(UserRole.BRANCH_EXECUTIVE, authData?.role);
    const isRestaurant: boolean = isBranchManager || isBranchExecutive;

    const [isEditMenuOpen, setIsEditMenuOpen] = useState(false);
    const handleEditMenuOpen = (): void => setIsEditMenuOpen(true);
    const handleEditMenuClose = (): void => setIsEditMenuOpen(false);

    const handleAddToCart = async (): Promise<void> => {
        if (!addItemToCartHandler) {
            return;
        }

        await addItemToCartHandler(menu._id);
    };
    // closeOpenMenuItemApi
    const handleCloseOpenButton = (menuItemId: string, isClosed: boolean): void => {
        showConfirmation({
            title: `Do you want to ${isClosed ? 'open' : 'close'} this menu`,
            description: 'Are you sure?',
            onAgree: () => handleCloseOpen(menuItemId),
            closeText: 'No',
            okayText: `Yes ${isClosed ? 'open' : 'close'}`,
        });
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

    return (
        <Card className="w-72 md:w-10/12">
            {/* modal start */}
            {menu && isBranchManager && !menu.isGlobal && isEditMenuOpen && (
                <MenuModal
                    initialValues={menu}
                    isEditMode={true}
                    isOpen={isEditMenuOpen}
                    handleClose={handleEditMenuClose}
                />
            )}
            {/* modal end */}

            <div className="relative flex flex-col md:flex-row md:justify-between bg-yellow-300 w-full">
                {/* Featured Card */}
                {menu.featured && (
                    <div className="absolute top-0 left-0 bg-yellow-500 text-white text-xs font-bold p-2">
                        Featured
                    </div>
                )}

                <div className="xs:w-6/8 md:w-72">
                    <img src={menu.imageUrl} alt={menu.name} className="w-full h-48 object-cover" />
                </div>

                <CardContent>
                    <Typography gutterBottom variant="h5" component="div">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-bold text-gray-900">{menu?.name}</h1>
                            {menu.isGlobal && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-100 text-indigo-800 border border-indigo-200">
                                    HQ Catalog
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
                            {menu.globalDisabled && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800 border border-rose-200">
                                    Disabled by Super Admin
                                </span>
                            )}
                        </div>
                    </Typography>
                    <Typography
                        component="p"
                        sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: {
                                xs: 3,
                                sm: 2,
                            },
                            WebkitBoxOrient: 'vertical',
                            width: {
                                xs: '100%',
                                // custom: 450,
                                sm: '100%',
                                md: 450,
                            },
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            wordWrap: 'break-word',
                            whiteSpace: 'normal',
                        }}
                    >
                        {menu.description}
                    </Typography>
                    <div className="flex">
                        <h2 className="text-lg font-semibold mt-4 flex items-center gap-3">
                            <Typography component="span"> Price: </Typography>
                            <Typography
                                component="span"
                                className={`text-yellow-600 ${menu.salePrice ? 'line-through' : ''}`}
                            >
                                ₹{menu.price}
                            </Typography>
                            <Typography component="span" className="text-yellow-600">
                                {menu.salePrice ? `₹${menu.salePrice}` : ''}
                            </Typography>
                        </h2>
                    </div>
                </CardContent>

                <div className="flex items-center justify-center px-4 py-2">
                    {isUser ? (
                        <CustomButton disabled={menu?.isClosed} onClick={handleAddToCart}>
                            {menu?.isClosed ? 'Not available' : 'Add to cart'}
                        </CustomButton>
                    ) : isRestaurant ? (
                        <div className="sm:w-full flex gap-2 md:flex-col md:gap-3">
                            {menu.globalDisabled ? (
                                <span className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-100 text-rose-700 border border-rose-200 text-center">
                                    Off Globally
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
                                <CustomButton onClick={handleEditMenuOpen} className="sm:w-full">
                                    Edit
                                </CustomButton>
                            )}
                        </div>
                    ) : (
                        <></>
                    )}
                </div>
            </div>
        </Card>
    );
};

export default MenuCard;
