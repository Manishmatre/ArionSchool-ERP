@echo off
echo Starting ArionSchool ERP Mobile App Build...
cd mobile
node scripts\build_app.js %*
cd ..

