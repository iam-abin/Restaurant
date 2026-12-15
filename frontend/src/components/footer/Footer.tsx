import { Link } from 'react-router';
import { CURRENT_YEAR } from '../../constants';
import { useAppSelector } from '../../redux/hooks';
import { UserRole } from '../../types';
import { checkRole } from '../../utils';

const Footer: React.FC = () => {
    const authData = useAppSelector((store) => store.authReducer.authData);
    const isCustomer = checkRole(UserRole.USER, authData?.role);
    const isAdmin =
        checkRole(UserRole.SUPER_ADMIN, authData?.role) || checkRole(UserRole.ADMIN, authData?.role);
    const isBranchExecutive = checkRole(UserRole.BRANCH_EXECUTIVE, authData?.role);

    const consoleRoute =
        authData && !isCustomer
            ? isAdmin
                ? '/admin'
                : isBranchExecutive
                  ? '/restaurant/orders'
                  : '/restaurant'
            : null;

    return (
        <footer className="bg-slate-950 border-t border-slate-800/80 text-slate-400 py-10 px-4">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="text-center sm:text-left">
                    <p className="text-sm font-bold text-white">
                        Restro<span className="text-amber-400">.</span> Multi-Branch Ordering Platform
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        &copy; {CURRENT_YEAR} Restro Application. All rights reserved.
                    </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-medium">
                    <a href="#catalog-showcase" className="hover:text-amber-400 transition-colors">
                        Browse Menu
                    </a>
                    {isCustomer ? (
                        <Link to="/raise-ticket" className="hover:text-amber-400 transition-colors">
                            Raise a Ticket
                        </Link>
                    ) : (
                        <Link to="/contact-us" className="hover:text-amber-400 transition-colors">
                            Contact Us
                        </Link>
                    )}
                    {!authData && (
                        <Link to="/auth" className="hover:text-amber-400 transition-colors">
                            Customer Login
                        </Link>
                    )}
                    {consoleRoute && (
                        <Link
                            to={consoleRoute}
                            className="text-amber-400 hover:text-amber-300 transition-colors"
                        >
                            Go to Console
                        </Link>
                    )}
                </div>
            </div>
        </footer>
    );
};

export default Footer;
