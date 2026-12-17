FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
ARG TARGETARCH
WORKDIR /fonte
COPY src/Omniflow.Domain/Omniflow.Domain.csproj src/Omniflow.Domain/
COPY src/Omniflow.Application/Omniflow.Application.csproj src/Omniflow.Application/
COPY src/Omniflow.Infrastructure/Omniflow.Infrastructure.csproj src/Omniflow.Infrastructure/
COPY src/Omniflow.API/Omniflow.API.csproj src/Omniflow.API/
RUN ARCH=$([ "$TARGETARCH" = "arm64" ] && echo arm64 || echo x64) \
 && dotnet restore src/Omniflow.API/Omniflow.API.csproj -a "$ARCH"
COPY src/ src/
RUN ARCH=$([ "$TARGETARCH" = "arm64" ] && echo arm64 || echo x64) \
 && dotnet publish src/Omniflow.API/Omniflow.API.csproj -c Release -a "$ARCH" --self-contained false --no-restore -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
COPY database/init ./database/init
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
USER $APP_UID
ENTRYPOINT ["dotnet", "Omniflow.API.dll"]
