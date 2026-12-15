import { useCallback, useEffect, useState } from 'react';
import {
    Button,
    Chip,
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
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import SubdirectoryArrowRightIcon from '@mui/icons-material/SubdirectoryArrowRight';
import { getAdminCategoriesApi, toggleAdminCategoryStatusApi } from '../../api/apiMethods/menu';
import { ICategorySummaryItem, ICategoryTreeItem } from '../../types';
import { hotToastMessage } from '../../utils';
import CategoryFormModal from './CategoryFormModal';
import TableRowsSkeleton from '../shimmer/TableRowsSkeleton';

interface ICategoriesPanelProps {
    categoryTree: ICategoryTreeItem[];
    onCategoriesUpdated: () => void;
}

const CategoriesPanel: React.FC<ICategoriesPanelProps> = ({ categoryTree, onCategoriesUpdated }) => {
    const [categories, setCategories] = useState<ICategorySummaryItem[]>([]);
    const [summary, setSummary] = useState({ total: 0, topLevel: 0, subCategories: 0, active: 0 });
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [typeFilter, setTypeFilter] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [editingCategory, setEditingCategory] = useState<ICategorySummaryItem | null>(null);
    const [defaultParentId, setDefaultParentId] = useState<string>('');

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchCategories = useCallback(async () => {
        setIsLoading(true);
        setLoadError(null);
        try {
            const res = await getAdminCategoriesApi({
                page,
                limit,
                search: debouncedSearch || undefined,
                type: typeFilter || undefined,
                status: statusFilter || undefined,
            });
            if (res.data) {
                setCategories(res.data.categories ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
                setSummary(res.data.summary ?? { total: 0, topLevel: 0, subCategories: 0, active: 0 });
            }
        } catch (error: unknown) {
            setLoadError((error as Error).message || 'Something went wrong');
            setCategories([]);
            setTotalCount(0);
            setSummary({ total: 0, topLevel: 0, subCategories: 0, active: 0 });
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, debouncedSearch, typeFilter, statusFilter]);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const handleToggleStatus = async (item: ICategorySummaryItem): Promise<void> => {
        try {
            const res = await toggleAdminCategoryStatusApi(item._id);
            hotToastMessage(res.message || 'Category status updated', 'success');
            await fetchCategories();
            onCategoriesUpdated();
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to update category status', 'error');
        }
    };

    const startItem = totalCount === 0 ? 0 : (page - 1) * limit + 1;
    const endItem = Math.min(page * limit, totalCount);

    return (
        <div className="space-y-5">
            {/* Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">Categories &amp; Subcategories</h3>
                        {loadError ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                                Something went wrong
                            </span>
                        ) : (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {summary.topLevel} Categories &bull; {summary.subCategories} Subcategories
                            </span>
                        )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                        Organize global products with top-level categories and nested subcategories.
                    </p>
                </div>

                <Button
                    variant="contained"
                    startIcon={<CategoryOutlinedIcon />}
                    onClick={() => {
                        setEditingCategory(null);
                        setDefaultParentId('');
                        setModalOpen(true);
                    }}
                    sx={{
                        backgroundColor: '#4f46e5',
                        '&:hover': { backgroundColor: '#4338ca' },
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '10px',
                        px: 2.5,
                    }}
                >
                    Add Category / Subcategory
                </Button>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
                <div className="md:col-span-5">
                    <TextField
                        fullWidth
                        size="small"
                        placeholder="Search categories or subcategories..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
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
                <div className="md:col-span-3">
                    <FormControl fullWidth size="small">
                        <InputLabel id="cat-type-filter-label">Level</InputLabel>
                        <Select
                            labelId="cat-type-filter-label"
                            value={typeFilter}
                            label="Level"
                            onChange={(e) => {
                                setTypeFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All Levels</MenuItem>
                            <MenuItem value="category">Top-Level Categories</MenuItem>
                            <MenuItem value="subcategory">Subcategories Only</MenuItem>
                        </Select>
                    </FormControl>
                </div>
                <div className="md:col-span-2">
                    <FormControl fullWidth size="small">
                        <InputLabel id="cat-status-filter-label">Status</InputLabel>
                        <Select
                            labelId="cat-status-filter-label"
                            value={statusFilter}
                            label="Status"
                            onChange={(e) => {
                                setStatusFilter(e.target.value);
                                setPage(1);
                            }}
                        >
                            <MenuItem value="">All</MenuItem>
                            <MenuItem value="active">Active</MenuItem>
                            <MenuItem value="inactive">Inactive</MenuItem>
                        </Select>
                    </FormControl>
                </div>
                <div className="md:col-span-2">
                    <FormControl fullWidth size="small">
                        <InputLabel id="cat-limit-label">Per Page</InputLabel>
                        <Select
                            labelId="cat-limit-label"
                            value={limit}
                            label="Per Page"
                            onChange={(e) => {
                                setLimit(Number(e.target.value));
                                setPage(1);
                            }}
                        >
                            <MenuItem value={5}>5 rows</MenuItem>
                            <MenuItem value={10}>10 rows</MenuItem>
                            <MenuItem value={20}>20 rows</MenuItem>
                        </Select>
                    </FormControl>
                </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
                {isLoading ? (
                    <TableRowsSkeleton rows={Math.min(limit, 6)} columns={5} hasAvatar={false} />
                ) : categories.length === 0 ? (
                    <div className="p-10 text-center text-sm text-slate-500">
                        No categories found. Click &ldquo;Add Category / Subcategory&rdquo; to create your
                        first product taxonomy.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                                    <th className="py-3.5 px-5">Name</th>
                                    <th className="py-3.5 px-4">Type</th>
                                    <th className="py-3.5 px-4">Parent / Children</th>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-sm">
                                {categories.map((cat) => {
                                    const isSub = Boolean(cat.parentId);
                                    return (
                                        <tr key={cat._id} className="hover:bg-slate-50/70 transition-colors">
                                            <td className="py-3.5 px-5">
                                                <div className="flex items-center gap-2">
                                                    {isSub && (
                                                        <SubdirectoryArrowRightIcon
                                                            sx={{ fontSize: 16 }}
                                                            className="text-slate-400"
                                                        />
                                                    )}
                                                    <div>
                                                        <p className="font-semibold text-slate-900">
                                                            {cat.name}
                                                        </p>
                                                        {cat.description && (
                                                            <p className="text-xs text-slate-500 truncate max-w-xs">
                                                                {cat.description}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <span
                                                    className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                                                        isSub
                                                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                    }`}
                                                >
                                                    {isSub ? 'Subcategory' : 'Category'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-xs text-slate-600">
                                                {isSub ? (
                                                    <span>
                                                        Under <strong>{cat.parentId?.name}</strong>
                                                    </span>
                                                ) : (
                                                    <span>
                                                        {cat.subCategoriesCount} subcategor
                                                        {cat.subCategoriesCount === 1 ? 'y' : 'ies'}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <Chip
                                                    size="small"
                                                    label={cat.isActive ? 'Active' : 'Disabled'}
                                                    color={cat.isActive ? 'success' : 'default'}
                                                    variant="outlined"
                                                />
                                            </td>
                                            <td className="py-3.5 px-5 text-right">
                                                <div className="inline-flex items-center gap-2">
                                                    {!isSub && (
                                                        <Button
                                                            size="small"
                                                            variant="outlined"
                                                            onClick={() => {
                                                                setEditingCategory(null);
                                                                setDefaultParentId(cat._id);
                                                                setModalOpen(true);
                                                            }}
                                                            sx={{
                                                                textTransform: 'none',
                                                                borderRadius: '8px',
                                                            }}
                                                        >
                                                            + Subcategory
                                                        </Button>
                                                    )}
                                                    <Tooltip title="Edit">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() => {
                                                                setEditingCategory(cat);
                                                                setDefaultParentId('');
                                                                setModalOpen(true);
                                                            }}
                                                            sx={{
                                                                color: '#475569',
                                                                border: '1px solid #e2e8f0',
                                                                borderRadius: '8px',
                                                            }}
                                                        >
                                                            <EditOutlinedIcon sx={{ fontSize: 16 }} />
                                                        </IconButton>
                                                    </Tooltip>
                                                    <Button
                                                        size="small"
                                                        variant="contained"
                                                        color={cat.isActive ? 'error' : 'success'}
                                                        onClick={() => handleToggleStatus(cat)}
                                                        sx={{ textTransform: 'none', borderRadius: '8px' }}
                                                    >
                                                        {cat.isActive ? 'Disable' : 'Activate'}
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <p className="text-xs text-slate-500">
                        Showing <span className="font-semibold text-slate-800">{startItem}</span>–
                        <span className="font-semibold text-slate-800">{endItem}</span> of{' '}
                        <span className="font-semibold text-slate-800">{totalCount}</span> items
                    </p>
                    <Pagination
                        shape="rounded"
                        color="primary"
                        count={totalPages}
                        page={page}
                        onChange={(_e, nextPage) => setPage(nextPage)}
                    />
                </div>
            </div>

            <CategoryFormModal
                open={modalOpen}
                editingCategory={editingCategory}
                defaultParentId={defaultParentId}
                categoryTree={categoryTree}
                onClose={() => setModalOpen(false)}
                onSuccess={async () => {
                    await fetchCategories();
                    onCategoriesUpdated();
                }}
            />
        </div>
    );
};

export default CategoriesPanel;
