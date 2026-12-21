import { Suspense } from 'react';
import NavBar from '../components/navbar/NavBar';
import { Outlet, useLocation } from 'react-router';
import Footer from '../components/footer/Footer';
import { useAppSelector } from '../redux/hooks';
import { RootState } from '../redux/store';
import { IUser, UserRole } from '../types';
import { checkRole } from '../utils';
import PageTransition from '../components/framer-motion/PageTransition';
import ImpersonationBanner from '../components/common/ImpersonationBanner';
import CustomerChatbotWidget from '../components/chatbot/CustomerChatbotWidget';
import { RouteContentSkeleton } from '../components/shimmer';

const MainLayout = () => {
    const currentUser: IUser | null = useAppSelector((store: RootState) => store.authReducer.authData);
    const location = useLocation();
    const isLandingPage = location.pathname === '/';

    return (
        <div className="flex flex-col min-h-screen w-full">
            {/* Header */}
            <header className="sticky top-0 z-50">
                <ImpersonationBanner />
                <NavBar currentUser={currentUser} />
            </header>

            {/* Main body content */}
            <main
                className={`flex-grow ${
                    isLandingPage
                        ? 'bg-slate-50'
                        : checkRole(UserRole.USER, currentUser?.role)
                          ? 'bg-gray-100'
                          : 'bg-white'
                }`}
            >
                <PageTransition>
                    {isLandingPage ? (
                        <Suspense fallback={<RouteContentSkeleton />}>
                            <Outlet />
                        </Suspense>
                    ) : (
                        <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                            <Suspense fallback={<RouteContentSkeleton />}>
                                <Outlet />
                            </Suspense>
                        </div>
                    )}
                </PageTransition>
            </main>

            {/* Footer */}
            <footer className="bg-slate-950">
                <Footer />
            </footer>
            <CustomerChatbotWidget currentUser={currentUser} />
        </div>
    );
};

export default MainLayout;
