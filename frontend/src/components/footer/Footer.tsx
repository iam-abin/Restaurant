import { Link } from 'react-router';
import { CURRENT_YEAR } from '../../constants';

const Footer: React.FC = () => {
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
                    <Link to="/auth" className="hover:text-amber-400 transition-colors">
                        Customer Login
                    </Link>
                    <Link to="/auth/branch" className="hover:text-amber-400 transition-colors">
                        Branch Operations Portal
                    </Link>
                    <Link to="/auth/super-admin" className="hover:text-amber-400 transition-colors">
                        Super Admin Console
                    </Link>
                </div>
            </div>
        </footer>
    );
};

export default Footer;
