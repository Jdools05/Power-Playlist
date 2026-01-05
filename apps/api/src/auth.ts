
import { FastifyInstance } from 'fastify';
import oauthPlugin from '@fastify/oauth2';
import { prisma } from './db.js';
import { toSharedUser } from './adapters.js';

declare module 'fastify' {
  interface Session {
    user?: {
      id: string;
    }
  }
}

interface GoogleUser {
    id: string;
    name: string;
    email: string;
    picture: string;
}


export function registerAuthRoutes(fastify: FastifyInstance) {

  // We are using Google OAuth2.
  // The user will need to generate their own client ID and secret.
  // I will add placeholders for these values in the environment variables.
  // The user should create a .env file in the apps/api directory and add the following:
  // GOOGLE_CLIENT_ID=your_google_client_id
  // GOOGLE_CLIENT_SECRET=your_google_client_secret
  const port = process.env.PORT || '3000';
  let apiBaseUrl = process.env.VITE_API_BASE_URL || 'http://localhost';
  if (apiBaseUrl.endsWith('/')) {
      apiBaseUrl = apiBaseUrl.slice(0, -1);
  }
  // check if the url has a port
  if (!apiBaseUrl.split('//')[1].includes(':')) {
      apiBaseUrl = `${apiBaseUrl}:${port}`;
  }

  fastify.register(oauthPlugin, {
    name: 'googleOAuth2',
    scope: ['profile', 'email'],
    credentials: {
      client: {
        id: process.env.GOOGLE_CLIENT_ID || '',
        secret: process.env.GOOGLE_CLIENT_SECRET || ''
      },
      auth: oauthPlugin.GOOGLE_CONFIGURATION
    },
    startRedirectPath: '/auth/google',
    callbackUri: `${apiBaseUrl}/auth/google/callback`,
  });



  fastify.get('/auth/google/callback', async function (request, reply) {
    const { token } = await fastify.googleOAuth2.getAccessTokenFromAuthorizationCodeFlow(request);
    
    const googleUser = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
            'Authorization': `Bearer ${token.access_token}`
        }
    }).then(res => res.json()) as GoogleUser;

    const user = await prisma.user.upsert({
      where: { email: googleUser.email },
      update: {
        name: googleUser.name,
        avatarUrl: googleUser.picture,
      },
      create: {
        id: googleUser.id,
        name: googleUser.name,
        email: googleUser.email,
        avatarUrl: googleUser.picture,
      },
    });
    
    request.session.user = { id: user.id };

    // Redirect to the frontend settings page
    return reply.redirect(`${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/settings`);
  });

  fastify.get('/me', async (request, reply) => {
    if (request.session.user) {
      const user = await prisma.user.findUnique({ where: { id: request.session.user.id } });
      if (user) {
        return toSharedUser(user);
      }
    }
    reply.code(401).send({ error: 'Unauthorized' });
  });

  fastify.post('/auth/logout', async (request, reply) => {
    if (request.session) {
      try {
        await request.session.destroy();
        reply.clearCookie('sessionId', {
          path: '/',
          httpOnly: true,
          secure: false, // set to true in production
          sameSite: 'lax'
        });
        return reply.code(200).send({ message: 'Logged out successfully' });
      } catch (err) {
        return reply.code(500).send({ message: 'Failed to logout' });
      }
    }
    return reply.code(200).send({ message: 'No session to destroy' });
  });
}
