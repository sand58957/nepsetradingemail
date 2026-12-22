# Packages a site already built by scripts/deploy.sh. Keep in step with the
# "runner" stage of frontend/Dockerfile.
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs
COPY public ./public
COPY --chown=nextjs:nodejs standalone ./
COPY --chown=nextjs:nodejs static ./.next/static
USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
CMD ["node", "server.js"]
