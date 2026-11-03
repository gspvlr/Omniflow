import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AvisosIlha } from './shared/avisos-ilha';

@Component({
  imports: [RouterOutlet, AvisosIlha],
  selector: 'app-root',
  template: `<router-outlet /><of-avisos-ilha />`,
})
export class App {}
