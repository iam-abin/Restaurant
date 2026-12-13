import { useCallback, useEffect, useState } from 'react';
import { Tab, Tabs } from '@mui/material';
import FastfoodOutlinedIcon from '@mui/icons-material/FastfoodOutlined';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import {
    getAdminCategoryTreeApi,
    getAdminProductsApi,
    toggleAdminProductStatusApi,
} from '../../api/apiMethods/menu';
import { IAdminProductItem, IAdminProductsSummary, ICategoryTreeItem } from '../../types';
import { hotToastMessage } from '../../utils';
import { useConfirmationContext } from '../../context/confirmationContext';
import ProductFormModal from '../../components/admin/ProductFormModal';
import ProductBranchesDrawer from '../../components/admin/ProductBranchesDrawer';
import CategoriesPanel from '../../components/admin/CategoriesPanel';
import GlobalProductsPanel from '../../components/admin/GlobalProductsPanel';

const INITIAL_SUMMARY: IAdminProductsSummary = {
    totalProducts: 0,
    globallyActive: 0,
    globallyDisabled: 0,
    totalBranches: 0,
};

const ProductsList: React.FC = () => {
    const { showConfirmation } = useConfirmationContext();
    const [activeTab, setActiveTab] = useState<number>(0);
    const [categoryTree, setCategoryTree] = useState<ICategoryTreeItem[]>([]);

    const [products, setProducts] = useState<IAdminProductItem[]>([]);
    const [summary, setSummary] = useState<IAdminProductsSummary>(INITIAL_SUMMARY);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [search, setSearch] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [categoryFilter, setCategoryFilter] = useState<string>('');
    const [subCategoryFilter, setSubCategoryFilter] = useState<string>('');
    const [page, setPage] = useState<number>(1);
    const [limit, setLimit] = useState<number>(10);
    const [totalPages, setTotalPages] = useState<number>(1);
    const [totalCount, setTotalCount] = useState<number>(0);

    const [modalOpen, setModalOpen] = useState<boolean>(false);
    const [editingProduct, setEditingProduct] = useState<IAdminProductItem | null>(null);
    const [branchesDrawerProduct, setBranchesDrawerProduct] = useState<IAdminProductItem | null>(null);

    const loadCategoryTree = useCallback(async () => {
        try {
            const res = await getAdminCategoryTreeApi();
            setCategoryTree(res.data ?? []);
        } catch {
            // Non-blocking fallback
        }
    }, []);

    useEffect(() => {
        loadCategoryTree();
    }, [loadCategoryTree]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [search]);

    const fetchProducts = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await getAdminProductsApi({
                page,
                limit,
                search: debouncedSearch || undefined,
                status: statusFilter || undefined,
                categoryId: categoryFilter || undefined,
                subCategoryId: subCategoryFilter || undefined,
            });
            if (res.data) {
                setProducts(res.data.products ?? []);
                setTotalPages(Math.max(res.data.numberOfPages || 1, 1));
                setTotalCount(res.data.totalCount ?? 0);
                setSummary(res.data.summary ?? INITIAL_SUMMARY);
            }
        } catch (error: unknown) {
            hotToastMessage((error as Error).message || 'Failed to load products', 'error');
        } finally {
            setIsLoading(false);
        }
    }, [page, limit, debouncedSearch, statusFilter, categoryFilter, subCategoryFilter]);

    useEffect(() => {
        fetchProducts();
    }, [fetchProducts]);

    const handleGlobalToggle = (product: IAdminProductItem): void => {
        showConfirmation({
            title: `${product.isClosed ? 'Enable' : 'Disable'} "${product.name}" globally?`,
            description: product.isClosed
                ? 'This product will become available across all branches (unless disabled by a specific branch).'
                : 'Disabling a product from Super Admin immediately hides/disables it across ALL branches.',
            okayText: product.isClosed ? 'Enable Globally' : 'Disable All Branches',
            closeText: 'Cancel',
            onAgree: async () => {
                try {
                    const res = await toggleAdminProductStatusApi(product._id);
                    hotToastMessage(res.message || 'Product global status updated', 'success');
                    await fetchProducts();
                } catch (error: unknown) {
                    hotToastMessage((error as Error).message || 'Failed to update product status', 'error');
                }
            },
        });
    };

    return (
        <div className="space-y-5">
            {/* Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Global Catalog
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">{summary.totalProducts}</p>
                    <p className="text-xs text-slate-500 mt-1">Shared menu products</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Globally Active
                    </p>
                    <p className="text-2xl font-bold text-emerald-600 mt-1">{summary.globallyActive}</p>
                    <p className="text-xs text-slate-500 mt-1">Enabled at HQ level</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Globally Disabled
                    </p>
                    <p className="text-2xl font-bold text-rose-600 mt-1">{summary.globallyDisabled}</p>
                    <p className="text-xs text-slate-500 mt-1">Turned off across all branches</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Categories Tree
                    </p>
                    <p className="text-2xl font-bold text-indigo-600 mt-1">{categoryTree.length}</p>
                    <p className="text-xs text-slate-500 mt-1">Active top-level categories</p>
                </div>
            </div>

            {/* Section Tabs */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm px-3">
                <Tabs
                    value={activeTab}
                    onChange={(_e, next: number) => setActiveTab(next)}
                    sx={{
                        '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 52 },
                    }}
                >
                    <Tab
                        icon={<FastfoodOutlinedIcon fontSize="small" />}
                        iconPosition="start"
                        label="Global Products"
                    />
                    <Tab
                        icon={<CategoryOutlinedIcon fontSize="small" />}
                        iconPosition="start"
                        label="Categories & Subcategories"
                    />
                </Tabs>
            </div>

            {activeTab === 0 && (
                <GlobalProductsPanel
                    products={products}
                    isLoading={isLoading}
                    categoryTree={categoryTree}
                    search={search}
                    onSearchChange={setSearch}
                    categoryFilter={categoryFilter}
                    onCategoryFilterChange={(val) => {
                        setCategoryFilter(val);
                        setSubCategoryFilter('');
                        setPage(1);
                    }}
                    subCategoryFilter={subCategoryFilter}
                    onSubCategoryFilterChange={(val) => {
                        setSubCategoryFilter(val);
                        setPage(1);
                    }}
                    statusFilter={statusFilter}
                    onStatusFilterChange={(val) => {
                        setStatusFilter(val);
                        setPage(1);
                    }}
                    page={page}
                    onPageChange={setPage}
                    limit={limit}
                    onLimitChange={(val) => {
                        setLimit(val);
                        setPage(1);
                    }}
                    totalPages={totalPages}
                    totalCount={totalCount}
                    onAddProduct={() => {
                        setEditingProduct(null);
                        setModalOpen(true);
                    }}
                    onEditProduct={(product) => {
                        setEditingProduct(product);
                        setModalOpen(true);
                    }}
                    onOpenBranches={setBranchesDrawerProduct}
                    onToggleGlobalStatus={handleGlobalToggle}
                />
            )}

            {activeTab === 1 && (
                <CategoriesPanel
                    categoryTree={categoryTree}
                    onCategoriesUpdated={() => {
                        loadCategoryTree();
                        fetchProducts();
                    }}
                />
            )}

            <ProductFormModal
                open={modalOpen}
                editingProduct={editingProduct}
                categoryTree={categoryTree}
                onClose={() => setModalOpen(false)}
                onSuccess={fetchProducts}
            />

            <ProductBranchesDrawer
                open={Boolean(branchesDrawerProduct)}
                product={branchesDrawerProduct}
                onClose={() => setBranchesDrawerProduct(null)}
                onCatalogChanged={fetchProducts}
            />
        </div>
    );
};

export default ProductsList;
