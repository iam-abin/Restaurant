import { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useLocation } from 'react-router';

const MODERN_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const PageTransition = ({ children }: { children: ReactNode }) => {
    const { pathname } = useLocation();
    const prefersReducedMotion = useReducedMotion();

    return (
        <motion.div
            key={pathname}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
                duration: prefersReducedMotion ? 0.12 : 0.22,
                ease: MODERN_EASE,
            }}
        >
            {children}
        </motion.div>
    );
};

export default PageTransition;
