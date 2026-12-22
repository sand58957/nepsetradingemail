# Packages a server already built by scripts/deploy.sh. Keep in step with the
# final stage of backend/Dockerfile.
FROM alpine:3.19
RUN apk add --no-cache ca-certificates tzdata
COPY server /server
COPY migrations /migrations
EXPOSE 8080
CMD ["/server"]
