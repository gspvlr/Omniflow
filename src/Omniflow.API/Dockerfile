FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /fonte
COPY src/ src/
RUN dotnet publish src/Omniflow.API -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Omniflow.API.dll"]