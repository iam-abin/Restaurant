import React from 'react';
import { Button, Dialog, DialogContent, IconButton } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import StarIcon from '@mui/icons-material/Star';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { IPublicShowcaseProduct } from '../../types';

interface IProductShowcaseModalProps {
    open: boolean;
    product: IPublicShowcaseProduct | null;
    onClose: () => void;
    onOrderAtBranch: (branchId: string) => void;
}

const ProductShowcaseModal: React.FC<IProductShowcaseModalProps> = ({
    open,
    product,
    onClose,
    onOrderAtBranch,
}) => {
    if (!product) return null;

    const hasDiscount = product.price > product.salePrice;
    const discountPct = hasDiscount
        ? Math.round(((product.price - product.salePrice) / product.price) * 100)
        : 0;
    const savingsAmount = hasDiscount ? product.price - product.salePrice : 0;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth="md"
            PaperProps={{ sx: { borderRadius: '24px', overflow: 'hidden' } }}
        >
            <DialogContent sx={{ p: 0 }}>
                <div className="grid grid-cols-1 md:grid-cols-12">
                    {/* Image Side */}
                    <div className="md:col-span-5 relative bg-slate-950 min-h-[260px] md:min-h-[420px]">
                        <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />

                        <div className="absolute top-4 left-4 flex flex-wrap gap-2">
                            {product.featured && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-400 text-slate-950 shadow">
                                    <StarIcon sx={{ fontSize: 14 }} />
                                    Chef&apos;s Pick
                                </span>
                            )}
                            {hasDiscount && (
                                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500 text-white shadow">
                                    Save {discountPct}%
                                </span>
                            )}
                        </div>

                        <div className="absolute bottom-4 left-4 right-4 text-white">
                            <p className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
                                {product.cuisine}
                            </p>
                            <p className="text-sm font-medium text-slate-200 mt-0.5">
                                Available at {product.availableBranchesCount} active branch
                                {product.availableBranchesCount === 1 ? '' : 'es'}
                            </p>
                        </div>
                    </div>

                    {/* Details Side */}
                    <div className="md:col-span-7 p-6 sm:p-7 flex flex-col justify-between bg-white relative">
                        <IconButton
                            onClick={onClose}
                            size="small"
                            sx={{
                                position: 'absolute',
                                top: 14,
                                right: 14,
                                color: '#64748b',
                                border: '1px solid #e2e8f0',
                            }}
                            aria-label="Close product details"
                        >
                            <CloseIcon fontSize="small" />
                        </IconButton>

                        <div className="space-y-4 pr-8">
                            <div className="flex flex-wrap gap-1.5">
                                {product.categoryName && (
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                        {product.categoryName}
                                    </span>
                                )}
                                {product.subCategoryName && (
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                        {product.subCategoryName}
                                    </span>
                                )}
                            </div>

                            <div>
                                <h2 className="text-2xl font-extrabold text-slate-900 leading-tight">
                                    {product.name}
                                </h2>
                                <div className="mt-3 flex items-baseline gap-3">
                                    <span className="text-3xl font-black text-slate-900">
                                        &#8377;{product.salePrice.toLocaleString('en-IN')}
                                    </span>
                                    {hasDiscount && (
                                        <>
                                            <span className="text-base text-slate-400 line-through">
                                                &#8377;{product.price.toLocaleString('en-IN')}
                                            </span>
                                            <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                                Save &#8377;{savingsAmount.toLocaleString('en-IN')}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>

                            <div>
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                                    Product Description
                                </h3>
                                <p className="text-sm text-slate-600 leading-relaxed">
                                    {product.description}
                                </p>
                            </div>

                            <div className="pt-2 border-t border-slate-100">
                                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                                    Available Branches Near You
                                </h3>
                                {product.availableBranches.length === 0 ? (
                                    <p className="text-xs text-slate-500">
                                        Currently out of stock across active branches.
                                    </p>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-44 overflow-y-auto pr-1">
                                        {product.availableBranches.map((branch) => (
                                            <button
                                                key={branch._id}
                                                type="button"
                                                onClick={() => onOrderAtBranch(branch._id)}
                                                className="text-left p-2.5 rounded-xl border border-slate-200 hover:border-orange-400 hover:bg-orange-50/40 transition-all flex items-center justify-between gap-2 group"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                                                        <StorefrontOutlinedIcon
                                                            sx={{ fontSize: 14 }}
                                                            className="text-orange-500 shrink-0"
                                                        />
                                                        {branch.name}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 truncate mt-0.5 flex items-center gap-1">
                                                        <AccessTimeOutlinedIcon sx={{ fontSize: 12 }} />~
                                                        {branch.deliveryTime} min
                                                        {branch.city ? ` • ${branch.city}` : ''}
                                                    </p>
                                                </div>
                                                <ArrowForwardIcon
                                                    sx={{ fontSize: 15 }}
                                                    className="text-slate-400 group-hover:text-orange-600 shrink-0"
                                                />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="pt-5 mt-5 border-t border-slate-100 flex justify-end">
                            <Button
                                variant="contained"
                                onClick={() => {
                                    if (product.availableBranches[0]) {
                                        onOrderAtBranch(product.availableBranches[0]._id);
                                    } else {
                                        onClose();
                                    }
                                }}
                                endIcon={<ArrowForwardIcon />}
                                sx={{
                                    backgroundColor: '#f97316',
                                    '&:hover': { backgroundColor: '#ea580c' },
                                    textTransform: 'none',
                                    fontWeight: 700,
                                    borderRadius: '12px',
                                    px: 3,
                                    py: 1,
                                }}
                            >
                                {product.availableBranches[0]
                                    ? `Order from ${product.availableBranches[0].name}`
                                    : 'Close'}
                            </Button>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
};

export default ProductShowcaseModal;
