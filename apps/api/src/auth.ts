
import { FastifyInstance } from 'fastify';
import oauthPlugin from '@fastify/oauth2';
import { db } from './db';
import { User } from '@power-playlist/shared';

declare module 'fastify' {
  interface Session {
    user?: {
      id: string;
    }
  }
}


export function registerAuthRoutes(fastify: FastifyInstance) {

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
    callbackUri: `${process.env.VITE_API_BASE_URL || 'http://localhost:3000'}/auth/google/callback`,
    successRedirect: `${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/settings`
  });



  fastify.get('/auth/google/callback', async function (request, reply) {
    const { token } = await this.googleOAuth2.getAccessTokenFromAuthorizationCodeFlow(request);
    
    const googleUser = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: {
            'Authorization': `Bearer ${token.access_token}`
        }
    }).then(res => res.json());

    let user = db.users.find(u => u.id === googleUser.id);

    if (!user) {
        const newUser: User = {
            id: googleUser.id,
            name: googleUser.name,
            email: googleUser.email,
            avatarUrl: googleUser.picture,
            createdAt: new Date(),
            updatedAt: new Date()
        };
        db.users.push(newUser);
        user = newUser;
    } else {
        user.name = googleUser.name;
        user.email = googleUser.email;
        user.avatarUrl = googleUser.picture;
        user.updatedAt = new Date();
    }
    
    request.session.user = { id: user.id };

    // Redirect to the frontend settings page
    return reply.redirect(`${process.env.VITE_FRONTEND_BASE_URL || 'http://localhost:5173'}/settings`);
  });

  fastify.get('/me', async (request, reply) => {
    if (request.session.user) {
      const user = db.users.find(u => u.id === request.session.user!.id);
      return user;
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
