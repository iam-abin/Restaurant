import { useMemo } from 'react';
import {
    Avatar,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    IconButton,
    InputAdornment,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    TextField,
    Tooltip,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import AddBoxOutlinedIcon from '@mui/icons-material/AddBoxOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import StarIcon from '@mui/icons-material/Star';
import { IAdminProductItem, ICategoryTreeItem } from '../../types';

interface IGlobalProductsPanelProps {
    products: IAdminProductItem[];
    isLoading: boolean;
    categoryTree: ICategoryTreeItem[];
    search: string;
    onSearchChange: (val: string) => void;
    categoryFilter: string;
    onCategoryFilterChange: (val: string) => void;
    subCategoryFilter: string;
    onSubCategoryFilterChange: (val: string) => void;
    statusFilter: string;
    onStatusFilterChange: (val: string) => void;
    page: number;
    onPageChange: (page: number) => void;
    limit: number;
    onLimitChange: (limit: number) => void;
    totalPages: number;
    totalCount: number;
    onAddProduct: () => void;
    onEditProduct: (product: IAdminProductItem) => void;
    onOpenBranches: (product: IAdminProductItem) => void;
    onToggleGlobalStatus: (product: IAdminProductItem) => void;
}

const GlobalProductsPanel: React.FC<IGlobalProductsPanelProps> = ({
    products,
    isLoading,
    categoryTree,
    search,
    onSearchChange,
    categoryFilter,
    onCategoryFilterChange,
    subCategoryFilter,
    onSubCategoryFilterChange,
    statusFilter,
    onStatusFilterChange,
    page,
    onPageChange,
    limit,
    onLimitChange,
    totalPages,
    totalCount,
    onAddProduct,
    onEditProduct,
    onOpenBranches,
    onToggleGlobalStatus,
}) => {
    const filterSubCategories = useMemo(() => {
        if (!categoryFilter) return [];
        return categoryTree.find((c) => c._id === categoryFilter)?.subCategories ?? [];
    }, [categoryTree, categoryFilter]);

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <div className="space-y-5">
            {/* Header & Primary Action */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <h2 className="text-xl font-bold text-slate-900">Master Product Catalog</h2>
                    <p className="text-xs text-slate-500 mt-1">
                        Publish products across every restaurant branch and inspect per-branch active/inactive
                        availability.
                    </p>
                </div>

                <Button
                    variant="contained"
                    startIcon={<AddBoxOutlinedIcon />}
                    onClick={onAddProduct}
                    sx={{
                        backgroundColor: '#4f46e5',
                        '&:hover': { backgroundColor: '#4338ca' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '12px',
                        px: 2.5,
                        py: 1,
                        boxShadow: '0 6px 18px rgba(79, 70, 229, 0.25)',
                    }}
                >
                    Add Product
                </Button>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-4">
                    <TextField
                        fullWidth
                        size="small"
                        placeholder="Search products..."
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        slotProps={{
                            input: {
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon fontSize="small" className="text-slate-400" />
                                    </InputAdornment>
                                ),
                            },
                        }}
                    />
                </div>

                <div className="md:col-span-2">
                    <FormControl fullWidth size="small">
                        <InputLabel id="prod-cat-filter-label">Category</InputLabel>
                        <Select
                            labelId="prod-cat-filter-label"
                            value={categoryFilter}
                            label="Category"
                            onChange={(e) => onCategoryFilterChange(e.target.value)}
                        >
                            <MenuItem value="">All Categories</MenuItem>
                            {categoryTree.map((cat) => (
                                <MenuItem key={cat._id} value={cat._id}>
                                    {cat.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>

                <div className="md:col-span-2">
                    <FormControl fullWidth size="small" disabled={!categoryFilter}>
                        <InputLabel id="prod-subcat-filter-label">Subcategory</InputLabel>
                        <Select
                            labelId="prod-subcat-filter-label"
                            value={subCategoryFilter}
                            label="Subcategory"
                            onChange={(e) => onSubCategoryFilterChange(e.target.value)}
                        >
                            <MenuItem value="">All Subcategories</MenuItem>
                            {filterSubCategories.map((sub) => (
                                <MenuItem key={sub._id} value={sub._id}>
                                    {sub.name}
                                </MenuItem>
                            ))}
                        </Select>
                    </FormControl>
                </div>

                <div className="md:col-span-2">
                    <FormControl fullWidth size="small">
                        <InputLabel id="products-status-filter-label">Global Status</InputLabel>
                        <Select
                            labelId="products-status-filter-label"
                            value={statusFilter}
                            label="Global Status"
                            onChange={(e) => onStatusFilterChange(e.target.value)}
                        >
                            <MenuItem value="">All</MenuItem>
                            <MenuItem value="active">Active</MenuItem>
                            <MenuItem value="disabled">Disabled</MenuItem>
                        </Select>
                    </FormControl>
                </div>

                <div className="md:col-span-2">
                    <FormControl fullWidth size="small">
                        <InputLabel id="products-limit-label">Per Page</InputLabel>
                        <Select
                            labelId="products-limit-label"
                            value={limit}
                            label="Per Page"
                            onChange={(e) => onLimitChange(Number(e.target.value))}
                        >
                            <MenuItem value={5}>5 rows</MenuItem>
                            <MenuItem value={10}>10 rows</MenuItem>
                            <MenuItem value={20}>20 rows</MenuItem>
                        </Select>
                    </FormControl>
                </div>
            </div>

            {/* Paginated Products Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <div className="flex justify-center py-14">
                        <CircularProgress />
                    </div>
                ) : products.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                            <FastfoodOutlinedIcon />
                        </div>
                        <p className="text-sm font-semibold text-slate-800">No global products found</p>
                        <p className="text-xs text-slate-500 mt-1">
                            Click &ldquo;Add Product&rdquo; to publish items that all restaurant branches can
                            sell.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Product</th>
                                    <th className="py-3.5 px-4">Category</th>
                                    <th className="py-3.5 px-4">Pricing</th>
                                    <th className="py-3.5 px-4">Branch Availability</th>
                                    <th className="py-3.5 px-4">HQ Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {products.map((product) => (
                                    <tr key={product._id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-4 px-5">
                                            <div className="flex items-center gap-3.5">
                                                <Avatar
                                                    src={product.imageUrl || undefined}
                                                    variant="rounded"
                                                    sx={{ width: 48, height: 48, borderRadius: '12px' }}
                                                >
                                                    <FastfoodOutlinedIcon fontSize="small" />
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="font-bold text-slate-900 truncate">
                                                            {product.name}
                                                        </p>
                                                        {product.featured && (
                                                            <StarIcon
                                                                sx={{ fontSize: 15 }}
                                                                className="text-amber-500 shrink-0"
                                                            />
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-slate-500 capitalize">
                                                        {product.cuisine}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-4 px-4">
                                            {product.categoryName ? (
                                                <div className="flex flex-wrap gap-1">
                                                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                        {product.categoryName}
                                                    </span>
                                                    {product.subCategoryName && (
                                                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                                            {product.subCategoryName}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-400">Uncategorized</span>
                                            )}
                                        </td>

                                        <td className="py-4 px-4">
                                            <p className="font-bold text-slate-900">
                                                &#8377;{product.salePrice.toLocaleString('en-IN')}
                                            </p>
                                            {product.price > product.salePrice && (
                                                <p className="text-xs text-slate-400 line-through">
                                                    &#8377;{product.price.toLocaleString('en-IN')}
                                                </p>
                                            )}
                                        </td>

                                        <td className="py-4 px-4">
                                            <button
                                                type="button"
                                                onClick={() => onOpenBranches(product)}
                                                className="flex flex-wrap items-center gap-1.5 group text-left"
                                            >
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 group-hover:bg-emerald-100 transition-colors">
                                                    {product.activeBranchesCount} Active
                                                </span>
                                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 group-hover:bg-rose-100 transition-colors">
                                                    {product.inactiveBranchesCount} Inactive
                                                </span>
                                            </button>
                                        </td>

                                        <td className="py-4 px-4">
                                            <Chip
                                                size="small"
                                                label={product.isClosed ? 'Disabled Globally' : 'Active'}
                                                color={product.isClosed ? 'error' : 'success'}
                                                variant="outlined"
                                            />
                                        </td>

                                        <td className="py-4 px-5 text-right">
                                            <div className="inline-flex items-center gap-2">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={
                                                        <StorefrontOutlinedIcon sx={{ fontSize: 16 }} />
                                                    }
                                                    onClick={() => onOpenBranches(product)}
                                                    sx={{
                                                        textTransform: 'none',
                                                        borderRadius: '10px',
                                                        fontWeight: 600,
                                                        borderColor: '#c7d2fe',
                                                        color: '#4338ca',
                                                        '&:hover': {
                                                            borderColor: '#4f46e5',
                                                            backgroundColor: '#eef2ff',
                                                        },
                                                    }}
                                                >
                                                    Branches
                                                </Button>

                                                <Tooltip title="Edit product">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() => onEditProduct(product)}
                                                        sx={{
                                                            color: '#475569',
                                                            border: '1px solid #e2e8f0',
                                                            borderRadius: '10px',
                                                        }}
                                                    >
                                                        <EditOutlinedIcon sx={{ fontSize: 17 }} />
                                                    </IconButton>
                                                </Tooltip>

                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    color={product.isClosed ? 'success' : 'error'}
                                                    onClick={() => onToggleGlobalStatus(product)}
                                                    sx={{
                                                        textTransform: 'none',
                                                        borderRadius: '10px',
                                                        fontWeight: 600,
                                                    }}
                                                >
                                                    {product.isClosed ? 'Enable' : 'Disable'}
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        Showing <span className="font-semibold text-slate-800">{startItem}</span>–
                        <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                        <span className="font-semibold text-slate-800">{totalCount}</span> products
                    </p>
                    <Pagination
                        shape="rounded"
                        color="primary"
                        count={totalPages}
                        page={page}
                        onChange={(_e, nextPage) => onPageChange(nextPage)}
                    />
                </div>
            </div>
        </div>
    );
};

export default GlobalProductsPanel;
