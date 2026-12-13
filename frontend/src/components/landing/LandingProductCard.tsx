import StarIcon from '@mui/icons-material/Star';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';

import { IPublicShowcaseProduct } from '../../types';

interface LandingProductCardProps {
    product: IPublicShowcaseProduct;
    onSelect: (product: IPublicShowcaseProduct) => void;
}

const LandingProductCard: React.FC<LandingProductCardProps> = ({ product, onSelect }) => {
    const hasDiscount = product.price > product.salePrice;
    const discountPct = hasDiscount
        ? Math.round(((product.price - product.salePrice) / product.price) * 100)
        : 0;

    return (
        <article className="group bg-white rounded-3xl border border-slate-200/90 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 overflow-hidden flex flex-col">
            <div className="relative h-56 overflow-hidden bg-slate-100">
                <img
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />

                <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
                    {product.featured && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-400 text-slate-950 shadow">
                            <StarIcon sx={{ fontSize: 13 }} />
                            Featured
                        </span>
                    )}
                    {hasDiscount && (
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500 text-white shadow">
                            -{discountPct}%
                        </span>
                    )}
                </div>

                <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-white text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-slate-950/75 backdrop-blur font-semibold capitalize">
                        {product.cuisine}
                    </span>
                    <span className="font-semibold">
                        {product.availableBranchesCount} branch
                        {product.availableBranchesCount === 1 ? '' : 'es'} live
                    </span>
                </div>
            </div>

            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                        {product.categoryName && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {product.categoryName}
                            </span>
                        )}
                        {product.subCategoryName && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                {product.subCategoryName}
                            </span>
                        )}
                    </div>

                    <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-orange-600 transition-colors">
                        {product.name}
                    </h3>
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
                        {product.description}
                    </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                    <div>
                        <span className="text-xl font-black text-slate-900">
                            &#8377;{product.salePrice.toLocaleString('en-IN')}
                        </span>
                        {hasDiscount && (
                            <span className="ml-2 text-xs text-slate-400 line-through">
                                &#8377;{product.price.toLocaleString('en-IN')}
                            </span>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => onSelect(product)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-orange-600 text-white text-xs font-bold transition-colors"
                    >
                        View Details
                        <ArrowForwardIcon sx={{ fontSize: 14 }} />
                    </button>
                </div>
            </div>
        </article>
    );
};

export default LandingProductCard;
