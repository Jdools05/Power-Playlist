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


export function registerAuthRoutes(fastify: FastifyInstance, options: any, done: () => void) {

  // We are using Google OAuth2.
  // The user will need to generate their own client ID and secret.
  // I will add placeholders for these values in the environment variables.
  // The user should create a .env file in the apps/api directory and add the following:
  // GOOGLE_CLIENT_ID=your_google_client_id
  // GOOGLE_CLIENT_SECRET=your_google_client_secret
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
    callbackUri: `${process.env.VITE_API_BASE_URL || 'http://localhost'}/auth/google/callback`,
  });



  fastify.get('/auth/google/callback', async function (request, reply) {
    console.log('--- OAuth Callback Initiated ---');
    console.log('Request query:', request.query);

    try {
      console.log('Attempting to get access token...');
      const { token } = await fastify.googleOAuth2.getAccessTokenFromAuthorizationCodeFlow(request);
      console.log('Access token received:', token);

      console.log('Fetching user info from Google...');
      const googleUser = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
          headers: {
              'Authorization': `Bearer ${token.access_token}`
          }
      }).then(res => res.json()) as GoogleUser;
      console.log('Google user info:', googleUser);

      console.log('Upserting user in database...');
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
      console.log('Database user:', user);

      console.log('Setting user in session...');
      request.session.user = { id: user.id };
      console.log('Session user set:', request.session.user);
      console.log('Full session object:', request.session);
      
      const redirectUrl = `${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/settings`;
      console.log(`--- Redirecting to ${redirectUrl} ---`);

      // This will save the session and send the Set-Cookie header with the redirect
      return reply.redirect(redirectUrl);
    } catch (error) {
      console.error('--- ERROR IN OAUTH CALLBACK ---', error);
      reply.code(500).send({ error: 'Internal Server Error during authentication' });
    }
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

    done();
}
