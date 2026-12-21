import 'reflect-metadata';
import 'express-async-errors';
import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import { NotFoundError } from './errors';
import { errorHandler, eventLogger, rateLimiter } from './middlewares';
import {
    authRoutes,
    blogRoutes,
    cartRoutes,
    chatbotRoutes,
    cuisineRoutes,
    dashboardRoutes,
    eventLogRoutes,
    featureSettingsRoutes,
    menuRoutes,
    orderRoutes,
    profileRoutes,
    ratingRoutes,
    rbacRoutes,
    restaurantRoutes,
    storageRoutes,
    stripeWebhookRoutes,
    supportRoutes,
} from './routes';
import { appConfig } from './config/app-config';
import { checkNodeEnvironment, winstonAppLogStream } from './utils';
import { NodeEnvironment } from './types';

const app: Application = express();

const isProductionENV: boolean = checkNodeEnvironment(NodeEnvironment.PRODUCTION);
const isTestENV: boolean = checkNodeEnvironment(NodeEnvironment.TEST);

// Set trust proxy
app.set('trust proxy', 1); // Trust the first proxy

// Middlewares
app.use(helmet());
app.disable('x-powered-by');
app.use(
    cors({
        origin: appConfig.FRONTEND_URLS,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
        allowedHeaders: ['Content-Type', 'Set-Cookie', 'Idempotency-Key'],
        credentials: true,
    }),
);

app.use(compression());
app.use(cookieParser());
if (!isProductionENV && !isTestENV) app.use(morgan('dev'));
if (!isTestENV) app.use(morgan('combined', { stream: winstonAppLogStream }));

app.use(rateLimiter({ limit: 10000, perRoute: false }));

// Webhook route: Use express.raw() to preserve the raw payload as a Buffer.
// This is necessary for signature verification of Stripe webhooks.
// It must be defined before express.json(), as express.json() modifies the request body.
app.use(`${appConfig.API_PREFIX}/webhook`, express.raw({ type: 'application/json' }), stripeWebhookRoutes);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(eventLogger);

// Other routes
app.use(`${appConfig.API_PREFIX}/auth`, authRoutes);
app.use(`${appConfig.API_PREFIX}/blogs`, blogRoutes);
app.use(`${appConfig.API_PREFIX}/cart`, cartRoutes);
app.use(`${appConfig.API_PREFIX}/chatbot`, chatbotRoutes);
app.use(`${appConfig.API_PREFIX}/cuisine`, cuisineRoutes);
app.use(`${appConfig.API_PREFIX}/dashboard`, dashboardRoutes);
app.use(`${appConfig.API_PREFIX}/event-logs`, eventLogRoutes);
app.use(`${appConfig.API_PREFIX}/menu`, menuRoutes);
app.use(`${appConfig.API_PREFIX}/order`, orderRoutes);
app.use(`${appConfig.API_PREFIX}/profile`, profileRoutes);
app.use(`${appConfig.API_PREFIX}/rating`, ratingRoutes);
app.use(`${appConfig.API_PREFIX}/rbac`, rbacRoutes);
app.use(`${appConfig.API_PREFIX}/restaurant`, restaurantRoutes);
app.use(`${appConfig.API_PREFIX}/settings`, featureSettingsRoutes);
app.use(`${appConfig.API_PREFIX}/storage`, storageRoutes);
app.use(`${appConfig.API_PREFIX}/support`, supportRoutes);

app.all('*', (req: Request, res: Response): never => {
    throw new NotFoundError();
});

app.use(errorHandler);

export { app };
